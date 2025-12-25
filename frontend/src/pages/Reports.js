import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { getReports, uploadReport, deleteReport, getFileUrl, createShare, getReportShares, revokeShare } from '../lib/api';
import { FileText, Upload, Search, Filter, Trash2, Download, Share2, Calendar as CalendarIcon, X, Eye, Users } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { cn } from '../lib/utils';

const REPORT_TYPES = [
  'Blood Test',
  'X-Ray',
  'MRI',
  'CT Scan',
  'ECG',
  'Ultrasound',
  'Prescription',
  'Vaccination',
  'Other'
];

const VITAL_TYPES = [
  'Blood Pressure',
  'Heart Rate',
  'Blood Sugar',
  'Cholesterol',
  'Hemoglobin',
  'Temperature',
  'Weight'
];

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [shares, setShares] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    report_type: '',
    vital_type: ''
  });
  
  // Upload form state
  const [uploadForm, setUploadForm] = useState({
    title: '',
    report_type: '',
    date: new Date(),
    notes: '',
    associated_vitals: [],
    file: null
  });
  const [uploading, setUploading] = useState(false);
  
  // Share form state
  const [shareEmail, setShareEmail] = useState('');
  const [sharing, setSharing] = useState(false);

  const fetchReports = useCallback(async () => {
    try {
      const params = {};
      if (filters.search) params.search = filters.search;
      if (filters.report_type) params.report_type = filters.report_type;
      if (filters.vital_type) params.vital_type = filters.vital_type;
      
      const response = await getReports(params);
      setReports(response.data);
    } catch (error) {
      console.error('Error fetching reports:', error);
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadForm.file) {
      toast.error('Please select a file');
      return;
    }
    
    setUploading(true);
    const formData = new FormData();
    formData.append('title', uploadForm.title);
    formData.append('report_type', uploadForm.report_type);
    formData.append('date', format(uploadForm.date, 'yyyy-MM-dd'));
    formData.append('notes', uploadForm.notes);
    formData.append('associated_vitals', uploadForm.associated_vitals.join(','));
    formData.append('file', uploadForm.file);
    
    try {
      await uploadReport(formData);
      toast.success('Report uploaded successfully');
      setUploadDialogOpen(false);
      setUploadForm({
        title: '',
        report_type: '',
        date: new Date(),
        notes: '',
        associated_vitals: [],
        file: null
      });
      fetchReports();
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error.response?.data?.detail || 'Failed to upload report');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this report?')) return;
    
    try {
      await deleteReport(id);
      toast.success('Report deleted');
      fetchReports();
    } catch (error) {
      toast.error('Failed to delete report');
    }
  };

  const handleDownload = async (report) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(getFileUrl(report.file_path), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = report.file_name;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error('Failed to download file');
    }
  };

  const openShareDialog = async (report) => {
    setSelectedReport(report);
    setShareDialogOpen(true);
    try {
      const response = await getReportShares(report.id);
      setShares(response.data);
    } catch (error) {
      console.error('Error fetching shares:', error);
    }
  };

  const handleShare = async (e) => {
    e.preventDefault();
    if (!shareEmail) return;
    
    setSharing(true);
    try {
      await createShare({
        report_id: selectedReport.id,
        shared_with_email: shareEmail
      });
      toast.success(`Report shared with ${shareEmail}`);
      setShareEmail('');
      const response = await getReportShares(selectedReport.id);
      setShares(response.data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to share report');
    } finally {
      setSharing(false);
    }
  };

  const handleRevokeShare = async (shareId) => {
    try {
      await revokeShare(shareId);
      toast.success('Access revoked');
      const response = await getReportShares(selectedReport.id);
      setShares(response.data);
    } catch (error) {
      toast.error('Failed to revoke access');
    }
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files[0] || e.target.files[0];
    if (file) {
      setUploadForm(prev => ({ ...prev, file }));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" data-testid="reports-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">Manage your medical reports</p>
        </div>
        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="upload-report-dialog-btn">
              <Upload className="w-4 h-4" />
              Upload Report
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Upload Medical Report</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleUpload} className="space-y-4">
              {/* File Upload Zone */}
              <div
                className={cn(
                  "upload-zone cursor-pointer",
                  uploadForm.file && "border-primary bg-primary/5"
                )}
                onClick={() => document.getElementById('file-input').click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleFileDrop}
              >
                <input
                  id="file-input"
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={handleFileDrop}
                  data-testid="file-input"
                />
                {uploadForm.file ? (
                  <div className="flex items-center gap-3">
                    <FileText className="w-8 h-8 text-primary" />
                    <div className="text-left">
                      <p className="font-medium">{uploadForm.file.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {(uploadForm.file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUploadForm(prev => ({ ...prev, file: null }));
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      Drop file here or click to browse
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      PDF or Images (max 10MB)
                    </p>
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    placeholder="Report title"
                    value={uploadForm.title}
                    onChange={(e) => setUploadForm(prev => ({ ...prev, title: e.target.value }))}
                    required
                    data-testid="report-title-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Report Type</Label>
                  <Select
                    value={uploadForm.report_type}
                    onValueChange={(value) => setUploadForm(prev => ({ ...prev, report_type: value }))}
                    required
                  >
                    <SelectTrigger data-testid="report-type-select">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {REPORT_TYPES.map(type => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Report Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                      data-testid="report-date-picker"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {format(uploadForm.date, 'PPP')}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={uploadForm.date}
                      onSelect={(date) => date && setUploadForm(prev => ({ ...prev, date }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label>Associated Vitals (optional)</Label>
                <div className="flex flex-wrap gap-2">
                  {VITAL_TYPES.map(type => (
                    <Button
                      key={type}
                      type="button"
                      variant={uploadForm.associated_vitals.includes(type) ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setUploadForm(prev => ({
                          ...prev,
                          associated_vitals: prev.associated_vitals.includes(type)
                            ? prev.associated_vitals.filter(v => v !== type)
                            : [...prev.associated_vitals, type]
                        }));
                      }}
                    >
                      {type}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Input
                  id="notes"
                  placeholder="Add any notes..."
                  value={uploadForm.notes}
                  onChange={(e) => setUploadForm(prev => ({ ...prev, notes: e.target.value }))}
                  data-testid="report-notes-input"
                />
              </div>

              <Button type="submit" className="w-full" disabled={uploading} data-testid="submit-upload-btn">
                {uploading ? 'Uploading...' : 'Upload Report'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search reports..."
                className="pl-9"
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                data-testid="search-reports-input"
              />
            </div>
            <Select
              value={filters.report_type}
              onValueChange={(value) => setFilters(prev => ({ ...prev, report_type: value === 'all' ? '' : value }))}
            >
              <SelectTrigger className="w-full sm:w-40" data-testid="filter-report-type">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Report Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {REPORT_TYPES.map(type => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filters.vital_type}
              onValueChange={(value) => setFilters(prev => ({ ...prev, vital_type: value === 'all' ? '' : value }))}
            >
              <SelectTrigger className="w-full sm:w-40" data-testid="filter-vital-type">
                <SelectValue placeholder="Vital Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Vitals</SelectItem>
                {VITAL_TYPES.map(type => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Reports Grid */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="spinner w-8 h-8"></div>
        </div>
      ) : reports.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
            <h3 className="text-lg font-medium mb-2">No reports found</h3>
            <p className="text-muted-foreground mb-4">
              {filters.search || filters.report_type || filters.vital_type
                ? "Try adjusting your filters"
                : "Upload your first medical report to get started"}
            </p>
            {!filters.search && !filters.report_type && !filters.vital_type && (
              <Button onClick={() => setUploadDialogOpen(true)}>
                Upload Report
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map((report) => (
            <Card key={report.id} className="report-card" data-testid={`report-card-${report.id}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
                    {report.report_type}
                  </span>
                </div>
                <h3 className="font-semibold mb-1 line-clamp-1">{report.title}</h3>
                <p className="text-sm text-muted-foreground mb-3">
                  {format(parseISO(report.date), 'MMM d, yyyy')}
                </p>
                {report.associated_vitals?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {report.associated_vitals.map(vital => (
                      <span key={vital} className="vital-badge bg-secondary text-secondary-foreground">
                        {vital}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2 pt-3 border-t border-border">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownload(report)}
                    data-testid={`download-btn-${report.id}`}
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openShareDialog(report)}
                    data-testid={`share-btn-${report.id}`}
                  >
                    <Share2 className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDelete(report.id)}
                    data-testid={`delete-btn-${report.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Share Dialog */}
      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <form onSubmit={handleShare} className="flex gap-2">
              <Input
                placeholder="Enter email address"
                type="email"
                value={shareEmail}
                onChange={(e) => setShareEmail(e.target.value)}
                required
                data-testid="share-email-input"
              />
              <Button type="submit" disabled={sharing} data-testid="share-submit-btn">
                {sharing ? 'Sharing...' : 'Share'}
              </Button>
            </form>
            
            {shares.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm text-muted-foreground">Shared with:</Label>
                {shares.map((share) => (
                  <div 
                    key={share.id} 
                    className="flex items-center justify-between p-3 rounded-lg bg-muted"
                  >
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">{share.shared_with_email}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => handleRevokeShare(share.id)}
                      data-testid={`revoke-share-${share.id}`}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
