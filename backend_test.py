#!/usr/bin/env python3

import requests
import sys
import json
import os
from datetime import datetime, timedelta
from pathlib import Path

class HealthWalletAPITester:
    def __init__(self, base_url="https://vitals-track-2.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details="", endpoint=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            status = "✅ PASS"
        else:
            status = "❌ FAIL"
        
        result = {
            "test_name": name,
            "success": success,
            "endpoint": endpoint,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        print(f"{status} - {name}: {details}")

    def make_request(self, method, endpoint, data=None, files=None, expected_status=200):
        """Make HTTP request with error handling"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        if files:
            headers.pop('Content-Type', None)  # Let requests set it for multipart

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, data=data, files=files, headers=headers)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            else:
                return False, f"Unsupported method: {method}"

            success = response.status_code == expected_status
            
            if success:
                try:
                    return True, response.json()
                except:
                    return True, {"message": "Success"}
            else:
                try:
                    error_detail = response.json().get('detail', f'Status {response.status_code}')
                except:
                    error_detail = f'Status {response.status_code}'
                return False, error_detail

        except Exception as e:
            return False, f"Request failed: {str(e)}"

    def test_auth_login(self):
        """Test login with existing user"""
        success, response = self.make_request(
            'POST', 
            'auth/login',
            data={"email": "test@example.com", "password": "test123"}
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            self.log_test("Login", True, f"Token received, User ID: {self.user_id}", "POST /auth/login")
            return True
        else:
            self.log_test("Login", False, f"Login failed: {response}", "POST /auth/login")
            return False

    def test_auth_me(self):
        """Test get current user"""
        success, response = self.make_request('GET', 'auth/me')
        
        if success and 'email' in response:
            self.log_test("Get Current User", True, f"User: {response['email']}", "GET /auth/me")
            return True
        else:
            self.log_test("Get Current User", False, f"Failed: {response}", "GET /auth/me")
            return False

    def test_dashboard_stats(self):
        """Test dashboard stats"""
        success, response = self.make_request('GET', 'dashboard/stats')
        
        if success and 'total_reports' in response:
            stats = f"Reports: {response['total_reports']}, Vitals: {response['total_vitals']}"
            self.log_test("Dashboard Stats", True, stats, "GET /dashboard/stats")
            return True
        else:
            self.log_test("Dashboard Stats", False, f"Failed: {response}", "GET /dashboard/stats")
            return False

    def test_create_vital(self):
        """Test creating a vital record"""
        vital_data = {
            "vital_type": "Blood Pressure",
            "value": "120/80",
            "unit": "mmHg",
            "notes": "Test vital record",
            "recorded_at": datetime.now().isoformat()
        }
        
        success, response = self.make_request('POST', 'vitals', data=vital_data, expected_status=200)
        
        if success and 'id' in response:
            vital_id = response['id']
            self.log_test("Create Vital", True, f"Vital ID: {vital_id}", "POST /vitals")
            return vital_id
        else:
            self.log_test("Create Vital", False, f"Failed: {response}", "POST /vitals")
            return None

    def test_get_vitals(self):
        """Test getting vitals list"""
        success, response = self.make_request('GET', 'vitals')
        
        if success and isinstance(response, list):
            count = len(response)
            self.log_test("Get Vitals", True, f"Found {count} vitals", "GET /vitals")
            return response
        else:
            self.log_test("Get Vitals", False, f"Failed: {response}", "GET /vitals")
            return []

    def test_get_vital_types(self):
        """Test getting vital types"""
        success, response = self.make_request('GET', 'vitals/types')
        
        if success and 'types' in response:
            types = response['types']
            self.log_test("Get Vital Types", True, f"Types: {types}", "GET /vitals/types")
            return True
        else:
            self.log_test("Get Vital Types", False, f"Failed: {response}", "GET /vitals/types")
            return False

    def test_delete_vital(self, vital_id):
        """Test deleting a vital record"""
        if not vital_id:
            self.log_test("Delete Vital", False, "No vital ID provided", "DELETE /vitals/{id}")
            return False
            
        success, response = self.make_request('DELETE', f'vitals/{vital_id}')
        
        if success:
            self.log_test("Delete Vital", True, f"Deleted vital {vital_id}", f"DELETE /vitals/{vital_id}")
            return True
        else:
            self.log_test("Delete Vital", False, f"Failed: {response}", f"DELETE /vitals/{vital_id}")
            return False

    def test_get_reports(self):
        """Test getting reports list"""
        success, response = self.make_request('GET', 'reports')
        
        if success and isinstance(response, list):
            count = len(response)
            self.log_test("Get Reports", True, f"Found {count} reports", "GET /reports")
            return response
        else:
            self.log_test("Get Reports", False, f"Failed: {response}", "GET /reports")
            return []

    def test_get_report_types(self):
        """Test getting report types"""
        success, response = self.make_request('GET', 'reports/types')
        
        if success and 'types' in response:
            types = response['types']
            self.log_test("Get Report Types", True, f"Types: {types}", "GET /reports/types")
            return True
        else:
            self.log_test("Get Report Types", False, f"Failed: {response}", "GET /reports/types")
            return False

    def test_upload_report(self):
        """Test uploading a report (create a dummy file)"""
        # Create a dummy PDF-like content for testing
        test_content = b"%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n/Pages 2 0 R\n>>\nendobj\n2 0 obj\n<<\n/Type /Pages\n/Kids [3 0 R]\n/Count 1\n>>\nendobj\n3 0 obj\n<<\n/Type /Page\n/Parent 2 0 R\n/MediaBox [0 0 612 792]\n>>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000074 00000 n \n0000000120 00000 n \ntrailer\n<<\n/Size 4\n/Root 1 0 R\n>>\nstartxref\n179\n%%EOF"
        
        files = {
            'file': ('test_report.pdf', test_content, 'application/pdf')
        }
        
        form_data = {
            'title': 'Test Medical Report',
            'report_type': 'Blood Test',
            'date': datetime.now().strftime('%Y-%m-%d'),
            'notes': 'Test upload via API',
            'associated_vitals': 'Blood Pressure,Heart Rate'
        }
        
        success, response = self.make_request(
            'POST', 
            'reports', 
            data=form_data, 
            files=files,
            expected_status=200
        )
        
        if success and 'id' in response:
            report_id = response['id']
            self.log_test("Upload Report", True, f"Report ID: {report_id}", "POST /reports")
            return report_id
        else:
            self.log_test("Upload Report", False, f"Failed: {response}", "POST /reports")
            return None

    def test_get_report(self, report_id):
        """Test getting a specific report"""
        if not report_id:
            self.log_test("Get Report", False, "No report ID provided", "GET /reports/{id}")
            return False
            
        success, response = self.make_request('GET', f'reports/{report_id}')
        
        if success and 'id' in response:
            self.log_test("Get Report", True, f"Retrieved report {report_id}", f"GET /reports/{report_id}")
            return response
        else:
            self.log_test("Get Report", False, f"Failed: {response}", f"GET /reports/{report_id}")
            return None

    def test_create_share(self, report_id):
        """Test sharing a report"""
        if not report_id:
            self.log_test("Create Share", False, "No report ID provided", "POST /shares")
            return None
            
        share_data = {
            "report_id": report_id,
            "shared_with_email": "test2@example.com",
            "access_type": "viewer"
        }
        
        success, response = self.make_request('POST', 'shares', data=share_data)
        
        if success and 'id' in response:
            share_id = response['id']
            self.log_test("Create Share", True, f"Share ID: {share_id}", "POST /shares")
            return share_id
        else:
            # This might fail if test2@example.com doesn't exist, which is expected
            self.log_test("Create Share", False, f"Failed (expected if user doesn't exist): {response}", "POST /shares")
            return None

    def test_get_my_shares(self):
        """Test getting my shares"""
        success, response = self.make_request('GET', 'shares/my-shares')
        
        if success and isinstance(response, list):
            count = len(response)
            self.log_test("Get My Shares", True, f"Found {count} shares", "GET /shares/my-shares")
            return response
        else:
            self.log_test("Get My Shares", False, f"Failed: {response}", "GET /shares/my-shares")
            return []

    def test_get_shared_with_me(self):
        """Test getting reports shared with me"""
        success, response = self.make_request('GET', 'shares/shared-with-me')
        
        if success and isinstance(response, list):
            count = len(response)
            self.log_test("Get Shared With Me", True, f"Found {count} shared reports", "GET /shares/shared-with-me")
            return response
        else:
            self.log_test("Get Shared With Me", False, f"Failed: {response}", "GET /shares/shared-with-me")
            return []

    def test_delete_report(self, report_id):
        """Test deleting a report"""
        if not report_id:
            self.log_test("Delete Report", False, "No report ID provided", "DELETE /reports/{id}")
            return False
            
        success, response = self.make_request('DELETE', f'reports/{report_id}')
        
        if success:
            self.log_test("Delete Report", True, f"Deleted report {report_id}", f"DELETE /reports/{report_id}")
            return True
        else:
            self.log_test("Delete Report", False, f"Failed: {response}", f"DELETE /reports/{report_id}")
            return False

    def run_all_tests(self):
        """Run comprehensive API tests"""
        print("🚀 Starting Health Wallet API Tests")
        print("=" * 50)
        
        # Test authentication first
        if not self.test_auth_login():
            print("❌ Authentication failed - stopping tests")
            return False
        
        # Test auth endpoints
        self.test_auth_me()
        
        # Test dashboard
        self.test_dashboard_stats()
        
        # Test vitals workflow
        vital_id = self.test_create_vital()
        self.test_get_vitals()
        self.test_get_vital_types()
        if vital_id:
            self.test_delete_vital(vital_id)
        
        # Test reports workflow
        self.test_get_reports()
        self.test_get_report_types()
        report_id = self.test_upload_report()
        if report_id:
            self.test_get_report(report_id)
            self.test_create_share(report_id)  # May fail if test user doesn't exist
            self.test_delete_report(report_id)
        
        # Test sharing endpoints
        self.test_get_my_shares()
        self.test_get_shared_with_me()
        
        return True

    def print_summary(self):
        """Print test summary"""
        print("\n" + "=" * 50)
        print("📊 TEST SUMMARY")
        print("=" * 50)
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        # Show failed tests
        failed_tests = [t for t in self.test_results if not t['success']]
        if failed_tests:
            print(f"\n❌ Failed Tests ({len(failed_tests)}):")
            for test in failed_tests:
                print(f"  - {test['test_name']}: {test['details']}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = HealthWalletAPITester()
    
    try:
        success = tester.run_all_tests()
        tester.print_summary()
        
        # Save detailed results
        results_file = "/app/test_reports/backend_test_results.json"
        with open(results_file, 'w') as f:
            json.dump({
                "timestamp": datetime.now().isoformat(),
                "total_tests": tester.tests_run,
                "passed_tests": tester.tests_passed,
                "success_rate": tester.tests_passed/tester.tests_run if tester.tests_run > 0 else 0,
                "test_results": tester.test_results
            }, f, indent=2)
        
        print(f"\n📄 Detailed results saved to: {results_file}")
        
        return 0 if success else 1
        
    except Exception as e:
        print(f"❌ Test execution failed: {str(e)}")
        return 1

if __name__ == "__main__":
    sys.exit(main())