import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { getVitals, createVital, deleteVital } from '../lib/api';
import { Heart, Plus, Trash2, Calendar as CalendarIcon, TrendingUp, Filter } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { format, parseISO, subDays } from 'date-fns';
import { toast } from 'sonner';

const VITAL_CONFIG = {
  'Blood Pressure': { unit: 'mmHg', placeholder: '120/80', color: 'hsl(var(--chart-1))' },
  'Heart Rate': { unit: 'bpm', placeholder: '72', color: 'hsl(var(--chart-2))' },
  'Blood Sugar': { unit: 'mg/dL', placeholder: '100', color: 'hsl(var(--chart-3))' },
  'Temperature': { unit: '°F', placeholder: '98.6', color: 'hsl(var(--chart-4))' },
  'Weight': { unit: 'kg', placeholder: '70', color: 'hsl(var(--chart-5))' },
  'Oxygen Level': { unit: '%', placeholder: '98', color: 'hsl(var(--chart-1))' },
  'Cholesterol': { unit: 'mg/dL', placeholder: '200', color: 'hsl(var(--chart-2))' },
};

export default function Vitals() {
  const [vitals, setVitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedType, setSelectedType] = useState('');
  const [dateRange, setDateRange] = useState({
    start: subDays(new Date(), 30),
    end: new Date()
  });
  
  const [vitalForm, setVitalForm] = useState({
    vital_type: '',
    value: '',
    unit: '',
    notes: '',
    recorded_at: new Date()
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchVitals = useCallback(async () => {
    try {
      const params = {};
      if (selectedType) params.vital_type = selectedType;
      if (dateRange.start) params.start_date = format(dateRange.start, 'yyyy-MM-dd');
      if (dateRange.end) params.end_date = format(dateRange.end, 'yyyy-MM-dd');
      
      const response = await getVitals(params);
      setVitals(response.data);
    } catch (error) {
      console.error('Error fetching vitals:', error);
      toast.error('Failed to load vitals');
    } finally {
      setLoading(false);
    }
  }, [selectedType, dateRange]);

  useEffect(() => {
    fetchVitals();
  }, [fetchVitals]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      await createVital({
        ...vitalForm,
        recorded_at: format(vitalForm.recorded_at, "yyyy-MM-dd'T'HH:mm:ss")
      });
      toast.success('Vital recorded successfully');
      setDialogOpen(false);
      setVitalForm({
        vital_type: '',
        value: '',
        unit: '',
        notes: '',
        recorded_at: new Date()
      });
      fetchVitals();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to record vital');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this vital record?')) return;
    
    try {
      await deleteVital(id);
      toast.success('Vital deleted');
      fetchVitals();
    } catch (error) {
      toast.error('Failed to delete vital');
    }
  };

  const handleTypeChange = (type) => {
    const config = VITAL_CONFIG[type];
    setVitalForm(prev => ({
      ...prev,
      vital_type: type,
      unit: config?.unit || ''
    }));
  };

  // Process data for chart
  const chartData = vitals
    .filter(v => !selectedType || v.vital_type === selectedType)
    .reduce((acc, vital) => {
      const date = vital.recorded_at.split('T')[0];
      const existing = acc.find(d => d.date === date);
      const numValue = parseFloat(vital.value.split('/')[0]);
      
      if (existing) {
        existing[vital.vital_type] = numValue;
      } else {
        acc.push({ date, [vital.vital_type]: numValue });
      }
      return acc;
    }, [])
    .sort((a, b) => a.date.localeCompare(b.date));

  const vitalTypes = [...new Set(vitals.map(v => v.vital_type))];

  return (
    <div className="space-y-6 animate-fade-in" data-testid="vitals-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Vitals</h1>
          <p className="text-muted-foreground">Track and monitor your health vitals</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="add-vital-dialog-btn">
              <Plus className="w-4 h-4" />
              Record Vital
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record New Vital</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Vital Type</Label>
                <Select
                  value={vitalForm.vital_type}
                  onValueChange={handleTypeChange}
                  required
                >
                  <SelectTrigger data-testid="vital-type-select">
                    <SelectValue placeholder="Select vital type" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(VITAL_CONFIG).map(type => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="value">Value</Label>
                  <Input
                    id="value"
                    placeholder={VITAL_CONFIG[vitalForm.vital_type]?.placeholder || 'Enter value'}
                    value={vitalForm.value}
                    onChange={(e) => setVitalForm(prev => ({ ...prev, value: e.target.value }))}
                    required
                    data-testid="vital-value-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unit">Unit</Label>
                  <Input
                    id="unit"
                    value={vitalForm.unit}
                    onChange={(e) => setVitalForm(prev => ({ ...prev, unit: e.target.value }))}
                    required
                    data-testid="vital-unit-input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Date & Time</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                      data-testid="vital-date-picker"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {format(vitalForm.recorded_at, 'PPP')}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={vitalForm.recorded_at}
                      onSelect={(date) => date && setVitalForm(prev => ({ ...prev, recorded_at: date }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Input
                  id="notes"
                  placeholder="Any notes..."
                  value={vitalForm.notes}
                  onChange={(e) => setVitalForm(prev => ({ ...prev, notes: e.target.value }))}
                  data-testid="vital-notes-input"
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting} data-testid="submit-vital-btn">
                {submitting ? 'Recording...' : 'Record Vital'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <Select
              value={selectedType}
              onValueChange={(value) => setSelectedType(value === 'all' ? '' : value)}
            >
              <SelectTrigger className="w-full sm:w-48" data-testid="filter-vital-type">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="All Vitals" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Vitals</SelectItem>
                {vitalTypes.map(type => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="justify-start" data-testid="date-range-picker">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(dateRange.start, 'MMM d')} - {format(dateRange.end, 'MMM d')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="range"
                  selected={{ from: dateRange.start, to: dateRange.end }}
                  onSelect={(range) => {
                    if (range?.from) {
                      setDateRange({
                        start: range.from,
                        end: range.to || range.from
                      });
                    }
                  }}
                  numberOfMonths={2}
                />
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      </Card>

      {/* Chart */}
      <Card data-testid="vitals-trend-chart">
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
                <AreaChart data={chartData}>
                  <defs>
                    {vitalTypes.map((type, index) => (
                      <linearGradient key={type} id={`gradient-${index}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={VITAL_CONFIG[type]?.color || `hsl(var(--chart-${(index % 5) + 1}))`} stopOpacity={0.3}/>
                        <stop offset="95%" stopColor={VITAL_CONFIG[type]?.color || `hsl(var(--chart-${(index % 5) + 1}))`} stopOpacity={0}/>
                      </linearGradient>
                    ))}
                  </defs>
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
                  {(selectedType ? [selectedType] : vitalTypes).map((type, index) => (
                    <Area
                      key={type}
                      type="monotone"
                      dataKey={type}
                      stroke={VITAL_CONFIG[type]?.color || `hsl(var(--chart-${(index % 5) + 1}))`}
                      fillOpacity={1}
                      fill={`url(#gradient-${index})`}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <Heart className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No vitals data available</p>
                <Button variant="link" onClick={() => setDialogOpen(true)} className="mt-2">
                  Record your first vital
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Vitals List */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Records</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="spinner w-6 h-6"></div>
            </div>
          ) : vitals.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Heart className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No vitals recorded yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {vitals.slice(0, 20).map((vital) => (
                <div
                  key={vital.id}
                  className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  data-testid={`vital-record-${vital.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div 
                      className="w-10 h-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${VITAL_CONFIG[vital.vital_type]?.color || 'hsl(var(--primary))'}20` }}
                    >
                      <Heart 
                        className="w-5 h-5" 
                        style={{ color: VITAL_CONFIG[vital.vital_type]?.color || 'hsl(var(--primary))' }}
                      />
                    </div>
                    <div>
                      <p className="font-medium">{vital.vital_type}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(parseISO(vital.recorded_at), 'MMM d, yyyy h:mm a')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xl font-semibold">{vital.value}</p>
                      <p className="text-sm text-muted-foreground">{vital.unit}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(vital.id)}
                      data-testid={`delete-vital-${vital.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
