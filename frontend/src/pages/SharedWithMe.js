import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { getSharedWithMe, getFileUrl } from '../lib/api';
import { FileText, Download, User, Calendar } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

export default function SharedWithMe() {
  const [sharedReports, setSharedReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSharedReports();
  }, []);

  const fetchSharedReports = async () => {
    try {
      const response = await getSharedWithMe();
      setSharedReports(response.data);
    } catch (error) {
      console.error('Error fetching shared reports:', error);
      toast.error('Failed to load shared reports');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (report) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(getFileUrl(report.file_path), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) {
        throw new Error('Download failed');
      }
      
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

  return (
    <div className="space-y-6 animate-fade-in" data-testid="shared-with-me-page">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Shared With Me</h1>
        <p className="text-muted-foreground">Reports that others have shared with you</p>
      </div>

      {/* Shared Reports */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="spinner w-8 h-8"></div>
        </div>
      ) : sharedReports.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
            <h3 className="text-lg font-medium mb-2">No shared reports</h3>
            <p className="text-muted-foreground">
              When someone shares a report with you, it will appear here
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {sharedReports.map(({ share, report, owner }) => (
            <Card key={share.id} className="report-card" data-testid={`shared-report-${share.id}`}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{report.title}</h3>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="w-4 h-4" />
                          Shared by {owner.name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {format(parseISO(report.date), 'MMM d, yyyy')}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                          {report.report_type}
                        </span>
                        {report.associated_vitals?.map(vital => (
                          <span 
                            key={vital} 
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-secondary text-secondary-foreground"
                          >
                            {vital}
                          </span>
                        ))}
                      </div>
                      {report.notes && (
                        <p className="text-sm text-muted-foreground mt-2">{report.notes}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 md:flex-shrink-0">
                    <Button
                      variant="outline"
                      className="gap-2"
                      onClick={() => handleDownload(report)}
                      data-testid={`download-shared-${share.id}`}
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
