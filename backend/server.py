from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import shutil

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'health-wallet-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# File upload directory
UPLOAD_DIR = ROOT_DIR / 'uploads'
UPLOAD_DIR.mkdir(exist_ok=True)

# Create the main app
app = FastAPI(title="Health Wallet API")

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ================== MODELS ==================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    created_at: str

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

class VitalCreate(BaseModel):
    vital_type: str  # BP, Sugar, Heart Rate, Temperature, Weight, etc.
    value: str
    unit: str
    notes: Optional[str] = None
    recorded_at: Optional[str] = None

class VitalResponse(BaseModel):
    id: str
    user_id: str
    vital_type: str
    value: str
    unit: str
    notes: Optional[str]
    recorded_at: str
    created_at: str

class ReportResponse(BaseModel):
    id: str
    user_id: str
    title: str
    report_type: str
    file_name: str
    file_path: str
    file_size: int
    associated_vitals: List[str]
    date: str
    notes: Optional[str]
    created_at: str

class ShareCreate(BaseModel):
    report_id: str
    shared_with_email: str
    access_type: str = "viewer"  # viewer only

class ShareResponse(BaseModel):
    id: str
    report_id: str
    owner_id: str
    shared_with_id: str
    shared_with_email: str
    access_type: str
    created_at: str

# ================== UTILITIES ==================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str) -> str:
    payload = {
        'user_id': user_id,
        'email': email,
        'exp': datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    payload = decode_token(credentials.credentials)
    user = await db.users.find_one({"id": payload['user_id']}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# ================== AUTH ROUTES ==================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    user_doc = {
        "id": user_id,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "name": user_data.name,
        "created_at": now
    }
    
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id, user_data.email)
    
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user_id,
            email=user_data.email,
            name=user_data.name,
            created_at=now
        )
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(login_data: UserLogin):
    user = await db.users.find_one({"email": login_data.email}, {"_id": 0})
    if not user or not verify_password(login_data.password, user['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user['id'], user['email'])
    
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user['id'],
            email=user['email'],
            name=user['name'],
            created_at=user['created_at']
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user['id'],
        email=current_user['email'],
        name=current_user['name'],
        created_at=current_user['created_at']
    )

# ================== VITALS ROUTES ==================

@api_router.post("/vitals", response_model=VitalResponse)
async def create_vital(vital_data: VitalCreate, current_user: dict = Depends(get_current_user)):
    vital_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    vital_doc = {
        "id": vital_id,
        "user_id": current_user['id'],
        "vital_type": vital_data.vital_type,
        "value": vital_data.value,
        "unit": vital_data.unit,
        "notes": vital_data.notes,
        "recorded_at": vital_data.recorded_at or now,
        "created_at": now
    }
    
    await db.vitals.insert_one(vital_doc)
    
    return VitalResponse(**vital_doc)

@api_router.get("/vitals", response_model=List[VitalResponse])
async def get_vitals(
    vital_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {"user_id": current_user['id']}
    
    if vital_type:
        query["vital_type"] = vital_type
    
    if start_date or end_date:
        date_filter = {}
        if start_date:
            date_filter["$gte"] = start_date
        if end_date:
            date_filter["$lte"] = end_date
        if date_filter:
            query["recorded_at"] = date_filter
    
    vitals = await db.vitals.find(query, {"_id": 0}).sort("recorded_at", -1).to_list(1000)
    return [VitalResponse(**v) for v in vitals]

@api_router.get("/vitals/types")
async def get_vital_types(current_user: dict = Depends(get_current_user)):
    types = await db.vitals.distinct("vital_type", {"user_id": current_user['id']})
    return {"types": types}

@api_router.delete("/vitals/{vital_id}")
async def delete_vital(vital_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.vitals.delete_one({"id": vital_id, "user_id": current_user['id']})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vital not found")
    return {"message": "Vital deleted"}

# ================== REPORTS ROUTES ==================

@api_router.post("/reports", response_model=ReportResponse)
async def upload_report(
    title: str = Form(...),
    report_type: str = Form(...),
    date: str = Form(...),
    notes: Optional[str] = Form(None),
    associated_vitals: str = Form(""),  # Comma-separated vital types
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    # Validate file type
    allowed_types = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp']
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="File type not allowed. Use PDF or images.")
    
    # Generate unique filename
    file_ext = Path(file.filename).suffix
    unique_filename = f"{uuid.uuid4()}{file_ext}"
    file_path = UPLOAD_DIR / unique_filename
    
    # Save file
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    file_size = file_path.stat().st_size
    
    report_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    vitals_list = [v.strip() for v in associated_vitals.split(",") if v.strip()]
    
    report_doc = {
        "id": report_id,
        "user_id": current_user['id'],
        "title": title,
        "report_type": report_type,
        "file_name": file.filename,
        "file_path": unique_filename,
        "file_size": file_size,
        "associated_vitals": vitals_list,
        "date": date,
        "notes": notes,
        "created_at": now
    }
    
    await db.reports.insert_one(report_doc)
    
    return ReportResponse(**report_doc)

@api_router.get("/reports", response_model=List[ReportResponse])
async def get_reports(
    report_type: Optional[str] = None,
    vital_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {"user_id": current_user['id']}
    
    if report_type:
        query["report_type"] = report_type
    
    if vital_type:
        query["associated_vitals"] = vital_type
    
    if start_date or end_date:
        date_filter = {}
        if start_date:
            date_filter["$gte"] = start_date
        if end_date:
            date_filter["$lte"] = end_date
        if date_filter:
            query["date"] = date_filter
    
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"notes": {"$regex": search, "$options": "i"}}
        ]
    
    reports = await db.reports.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return [ReportResponse(**r) for r in reports]

@api_router.get("/reports/types")
async def get_report_types(current_user: dict = Depends(get_current_user)):
    types = await db.reports.distinct("report_type", {"user_id": current_user['id']})
    return {"types": types}

@api_router.get("/reports/{report_id}", response_model=ReportResponse)
async def get_report(report_id: str, current_user: dict = Depends(get_current_user)):
    # Check if user owns the report or has shared access
    report = await db.reports.find_one({"id": report_id}, {"_id": 0})
    
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    # Check ownership or shared access
    if report['user_id'] != current_user['id']:
        shared = await db.shares.find_one({
            "report_id": report_id,
            "shared_with_id": current_user['id']
        })
        if not shared:
            raise HTTPException(status_code=403, detail="Access denied")
    
    return ReportResponse(**report)

@api_router.delete("/reports/{report_id}")
async def delete_report(report_id: str, current_user: dict = Depends(get_current_user)):
    report = await db.reports.find_one({"id": report_id, "user_id": current_user['id']}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    # Delete file
    file_path = UPLOAD_DIR / report['file_path']
    if file_path.exists():
        file_path.unlink()
    
    # Delete report
    await db.reports.delete_one({"id": report_id})
    
    # Delete shares
    await db.shares.delete_many({"report_id": report_id})
    
    return {"message": "Report deleted"}

@api_router.get("/files/{filename}")
async def get_file(filename: str, current_user: dict = Depends(get_current_user)):
    # Check if user has access to the file
    report = await db.reports.find_one({"file_path": filename}, {"_id": 0})
    
    if not report:
        raise HTTPException(status_code=404, detail="File not found")
    
    # Check ownership or shared access
    if report['user_id'] != current_user['id']:
        shared = await db.shares.find_one({
            "report_id": report['id'],
            "shared_with_id": current_user['id']
        })
        if not shared:
            raise HTTPException(status_code=403, detail="Access denied")
    
    file_path = UPLOAD_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(file_path, filename=report['file_name'])

# ================== SHARING ROUTES ==================

@api_router.post("/shares", response_model=ShareResponse)
async def create_share(share_data: ShareCreate, current_user: dict = Depends(get_current_user)):
    # Verify report ownership
    report = await db.reports.find_one({"id": share_data.report_id, "user_id": current_user['id']}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    # Find user to share with
    shared_user = await db.users.find_one({"email": share_data.shared_with_email}, {"_id": 0})
    if not shared_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if shared_user['id'] == current_user['id']:
        raise HTTPException(status_code=400, detail="Cannot share with yourself")
    
    # Check if already shared
    existing = await db.shares.find_one({
        "report_id": share_data.report_id,
        "shared_with_id": shared_user['id']
    })
    if existing:
        raise HTTPException(status_code=400, detail="Already shared with this user")
    
    share_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    share_doc = {
        "id": share_id,
        "report_id": share_data.report_id,
        "owner_id": current_user['id'],
        "shared_with_id": shared_user['id'],
        "shared_with_email": share_data.shared_with_email,
        "access_type": "viewer",
        "created_at": now
    }
    
    await db.shares.insert_one(share_doc)
    
    return ShareResponse(**share_doc)

@api_router.get("/shares/my-shares", response_model=List[ShareResponse])
async def get_my_shares(current_user: dict = Depends(get_current_user)):
    """Get reports I've shared with others"""
    shares = await db.shares.find({"owner_id": current_user['id']}, {"_id": 0}).to_list(1000)
    return [ShareResponse(**s) for s in shares]

@api_router.get("/shares/shared-with-me")
async def get_shared_with_me(current_user: dict = Depends(get_current_user)):
    """Get reports others have shared with me"""
    shares = await db.shares.find({"shared_with_id": current_user['id']}, {"_id": 0}).to_list(1000)
    
    # Get report details
    result = []
    for share in shares:
        report = await db.reports.find_one({"id": share['report_id']}, {"_id": 0})
        owner = await db.users.find_one({"id": share['owner_id']}, {"_id": 0, "password": 0})
        if report and owner:
            result.append({
                "share": ShareResponse(**share),
                "report": ReportResponse(**report),
                "owner": {"id": owner['id'], "name": owner['name'], "email": owner['email']}
            })
    
    return result

@api_router.delete("/shares/{share_id}")
async def revoke_share(share_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.shares.delete_one({"id": share_id, "owner_id": current_user['id']})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Share not found")
    return {"message": "Share revoked"}

@api_router.get("/shares/report/{report_id}", response_model=List[ShareResponse])
async def get_report_shares(report_id: str, current_user: dict = Depends(get_current_user)):
    """Get all shares for a specific report"""
    # Verify ownership
    report = await db.reports.find_one({"id": report_id, "user_id": current_user['id']}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    shares = await db.shares.find({"report_id": report_id}, {"_id": 0}).to_list(1000)
    return [ShareResponse(**s) for s in shares]

# ================== DASHBOARD STATS ==================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    user_id = current_user['id']
    
    # Count reports
    total_reports = await db.reports.count_documents({"user_id": user_id})
    
    # Count vitals
    total_vitals = await db.vitals.count_documents({"user_id": user_id})
    
    # Count shared reports
    shared_count = await db.shares.count_documents({"owner_id": user_id})
    
    # Count reports shared with me
    shared_with_me = await db.shares.count_documents({"shared_with_id": user_id})
    
    # Get latest vitals by type
    latest_vitals = {}
    vital_types = await db.vitals.distinct("vital_type", {"user_id": user_id})
    for vtype in vital_types:
        latest = await db.vitals.find_one(
            {"user_id": user_id, "vital_type": vtype},
            {"_id": 0},
            sort=[("recorded_at", -1)]
        )
        if latest:
            latest_vitals[vtype] = latest
    
    return {
        "total_reports": total_reports,
        "total_vitals": total_vitals,
        "shared_count": shared_count,
        "shared_with_me": shared_with_me,
        "latest_vitals": latest_vitals
    }

# ================== ROOT ==================

@api_router.get("/")
async def root():
    return {"message": "Health Wallet API", "version": "1.0.0"}

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
