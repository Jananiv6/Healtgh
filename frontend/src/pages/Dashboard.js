import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { getDashboardStats, getVitals } from '../lib/api';
import { FileText, Heart, Share2, Users, Plus, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

const VITAL_COLORS = {
  'Blood Pressure': 'hsl(var(--chart-1))',
  'Heart Rate': 'hsl(var(--chart-2))',
  'Blood Sugar': 'hsl(var(--chart-3))',
  'Temperature': 'hsl(var(--chart-4))',
  'Weight': 'hsl(var(--chart-5))',
};

const VITAL_UNITS = {
  'Blood Pressure': 'mmHg',
  'Heart Rate': 'bpm',
  'Blood Sugar': 'mg/dL',
  'Temperature': '°F',
  'Weight': 'kg',
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [vitalsData, setVitalsData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, vitalsRes] = await Promise.all([
        getDashboardStats(),
        getVitals({ limit: 30 })
      ]);
      setStats(statsRes.data);
      setVitalsData(vitalsRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  // Process vitals for chart - group by date
  const processChartData = () => {
    const grouped = {};
    vitalsData.forEach(vital => {
      const date = vital.recorded_at.split('T')[0];
      if (!grouped[date]) {
        grouped[date] = { date };
      }
      // For numeric values, parse them
      const numValue = parseFloat(vital.value.split('/')[0]); // Handle BP format "120/80"
      grouped[date][vital.vital_type] = numValue;
    });
    return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  };

  const chartData = processChartData();
  const vitalTypes = [...new Set(vitalsData.map(v => v.vital_type))];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="spinner w-8 h-8"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Your health overview at a glance</p>
        </div>
        <div className="flex gap-3">
          <Link to="/reports">
            <Button variant="outline" className="gap-2" data-testid="upload-report-btn">
              <Plus className="w-4 h-4" />
              Upload Report
            </Button>
          </Link>
          <Link to="/vitals">
            <Button className="gap-2" data-testid="add-vital-btn">
              <Plus className="w-4 h-4" />
              Add Vital
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="card-hover" data-testid="stat-reports">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Reports</p>
                <p className="text-3xl font-bold mt-1">{stats?.total_reports || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <FileText className="w-6 h-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover" data-testid="stat-vitals">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Vitals Recorded</p>
                <p className="text-3xl font-bold mt-1">{stats?.total_vitals || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center">
                <Heart className="w-6 h-6 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover" data-testid="stat-shared">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Reports Shared</p>
                <p className="text-3xl font-bold mt-1">{stats?.shared_count || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center">
                <Share2 className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover" data-testid="stat-shared-with-me">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Shared With Me</p>
                <p className="text-3xl font-bold mt-1">{stats?.shared_with_me || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Vitals Chart */}
        <Card className="lg:col-span-2" data-testid="vitals-chart">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Vitals Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(date) => format(parseISO(date), 'MMM d')}
                      className="text-muted-foreground text-xs"
                    />
                    <YAxis className="text-muted-foreground text-xs" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px'
                      }}
                      labelFormatter={(date) => format(parseISO(date), 'MMM d, yyyy')}
                    />
                    {vitalTypes.map((type, index) => (
                      <Line
                        key={type}
                        type="monotone"
                        dataKey={type}
                        stroke={VITAL_COLORS[type] || `hsl(var(--chart-${(index % 5) + 1}))`}
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-72 flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <Heart className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>No vitals recorded yet</p>
                  <Link to="/vitals">
                    <Button variant="link" className="mt-2">Record your first vital</Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Latest Vitals */}
        <Card data-testid="latest-vitals">
          <CardHeader>
            <CardTitle>Latest Readings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats?.latest_vitals && Object.keys(stats.latest_vitals).length > 0 ? (
              Object.entries(stats.latest_vitals).map(([type, vital]) => (
                <div 
                  key={type} 
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                >
                  <div>
                    <p className="text-sm text-muted-foreground">{type}</p>
                    <p className="font-semibold text-lg">
                      {vital.value} <span className="text-sm font-normal text-muted-foreground">{vital.unit}</span>
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Minus className="w-4 h-4 text-primary" />
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Heart className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p>No vitals recorded</p>
              </div>
            )}
            <Link to="/vitals" className="block">
              <Button variant="outline" className="w-full mt-2">
                View All Vitals
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
