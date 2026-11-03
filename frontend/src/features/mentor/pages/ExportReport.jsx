import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  exportToCSV,
  exportToExcel,
  exportToPDF,
  formatActivityDataForExport,
  formatAssignmentsForExport,
  formatQuizzesForExport,
  formatTasksForExport,
} from '../utils/exportUtils';
import { mentorReportService } from '../services/mentorReportService';
import {
  BarChart3,
  ListTodo,
  FileText,
  HelpCircle,
  Download,
  Lightbulb,
  Zap,
  Lock,
  Smartphone,
  Loader,
  Sheet,
  File,
  Database,
  CalendarDays,
  Activity,
} from 'lucide-react';

const ExportReport = () => {
  const location = useLocation();
  const [selectedFormat, setSelectedFormat] = useState('excel');
  const [selectedDataType, setSelectedDataType] = useState('activities');
  const [dateRange, setDateRange] = useState('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [reportRows, setReportRows] = useState([]);
  const [isReportLoading, setIsReportLoading] = useState(true);
  const [reportError, setReportError] = useState('');

  useEffect(() => {
    let active = true;
    const fetchReport = async () => {
      setIsReportLoading(true);
      setReportError('');
      try {
        let since;
        let until;
        if (dateRange === '7days' || dateRange === '30days') {
          const start = new Date();
          start.setDate(start.getDate() - (dateRange === '7days' ? 7 : 30));
          since = start.toISOString();
          until = new Date().toISOString();
        } else if (dateRange === 'custom') {
          if (!customStartDate || !customEndDate) {
            throw new Error('Choose both dates for a custom report range.');
          }
          const start = new Date(`${customStartDate}T00:00:00`);
          const end = new Date(`${customEndDate}T00:00:00`);
          if (start > end) {
            throw new Error('The report start date must be on or before its end date.');
          }
          since = start.toISOString();
          end.setDate(end.getDate() + 1);
          until = end.toISOString();
        }
        const data = await mentorReportService.getReport({
          type: selectedDataType,
          since,
          until,
          studentName: location.state?.studentName,
        });
        if (active) setReportRows(data);
      } catch (err) {
        if (active) {
          setReportRows([]);
          setReportError(err.response?.data?.message || err.message || 'Failed to load report data.');
        }
      } finally {
        if (active) setIsReportLoading(false);
      }
    };

    fetchReport();
    return () => {
      active = false;
    };
  }, [selectedDataType, dateRange, customStartDate, customEndDate, location.state?.studentName]);

  const getFilteredData = () => {
    switch (selectedDataType) {
      case 'activities':
        return formatActivityDataForExport(reportRows);
      case 'assignments':
        return formatAssignmentsForExport(reportRows);
      case 'quizzes':
        return formatQuizzesForExport(reportRows);
      case 'tasks':
        return formatTasksForExport(reportRows);
      case 'projects':
        return formatAssignmentsForExport(reportRows);
      case 'assessments':
        return reportRows.map((row) => ({
          'Assessment': row.title,
          'Type': row.type,
          'Student Name': row.studentName,
          'Submitted Date': row.date ? new Date(row.date).toLocaleDateString() : '',
          'Status': row.status,
          'Score': row.score,
          'Total Marks': row.totalMarks,
          'Percentage': row.percentage,
        }));
      default:
        return [];
    }
  };

  const handleExport = async () => {
    setIsLoading(true);
    setExportStatus('');

    try {
      const data = getFilteredData();

      if (data.length === 0) {
        setExportStatus('No data to export');
        setIsLoading(false);
        return;
      }

      const timestamp = new Date().toLocaleDateString('en-IN').replace(/\//g, '-');
      const studentPrefix = location.state?.studentName ? `${location.state.studentName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_` : '';
      const filename = `${studentPrefix}${selectedDataType}_report_${timestamp}`;
      const reportTitle = location.state?.studentName
        ? `Progress Report - ${location.state.studentName} (${selectedDataType.charAt(0).toUpperCase() + selectedDataType.slice(1)})`
        : `${selectedDataType.charAt(0).toUpperCase() + selectedDataType.slice(1)} Report`;

      if (selectedFormat === 'csv') {
        exportToCSV(data, `${filename}.csv`);
      } else if (selectedFormat === 'pdf') {
        await exportToPDF(data, `${filename}.pdf`, reportTitle);
      } else {
        exportToExcel(data, `${filename}.xlsx`);
      }

      setExportStatus(`✅ Successfully exported ${selectedDataType} as ${selectedFormat.toUpperCase()}`);
      setTimeout(() => setExportStatus(''), 3000);
    } catch (error) {
      setExportStatus(`❌ Export failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', padding: '32px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <BarChart3 size={32} color="#0284c7" />
            <h1 style={{ fontSize: '32px', fontWeight: 'bold', color: '#0f172a', margin: 0 }}>
              Export Activity Report
            </h1>
          </div>
          <p style={{ color: '#64748b', fontSize: '14px', margin: 0 }}>
            Export your mentoring activities, assignments, quizzes, and tasks in your preferred format
          </p>
        </div>

        {location.state?.studentName && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 18px',
            borderRadius: '12px',
            marginBottom: '24px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1e40af',
            fontSize: '13px',
            fontWeight: '600'
          }}>
            <span>Progress Report context for mentee: <strong>{location.state.studentName}</strong></span>
          </div>
        )}

        {reportError && (
          <div style={{
            padding: '12px 16px',
            borderRadius: '8px',
            marginBottom: '16px',
            backgroundColor: '#fef2f2',
            color: '#991b1b',
            fontSize: '13px',
            border: '1px solid #fca5a5'
          }}>
            {reportError}
          </div>
        )}

        {/* Main Content Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
          {/* Left Column - Configuration */}
          <div>
            {/* Data Type Selection */}
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: '24px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              border: '1px solid #e2e8f0'
            }}>
              <h2 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '16px' }}>
                Select Data Type
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[
                  { value: 'activities', label: 'Activities & Sessions', desc: 'Mentor-led sessions and activities', icon: CalendarDays },
                  { value: 'assignments', label: 'Assignments', desc: 'Assignment details and submissions', icon: FileText },
                  { value: 'quizzes', label: 'Quizzes', desc: 'Quiz performance data', icon: HelpCircle },
                  { value: 'assessments', label: 'Assessments', desc: 'Assessment submissions and scores', icon: Activity },
                  { value: 'projects', label: 'Projects', desc: 'Student project submissions and reviews', icon: FileText },
                  { value: 'tasks', label: 'Tasks', desc: 'Project milestones and progress', icon: ListTodo }
                ].map(option => {
                  const IconComponent = option.icon;
                  return (
                    <label key={option.value} style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      backgroundColor: selectedDataType === option.value ? '#f0f9ff' : '#ffffff',
                      border: selectedDataType === option.value ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      transition: 'all 0.2s',
                      gap: '12px'
                    }}>
                      <input
                        type="radio"
                        name="dataType"
                        value={option.value}
                        checked={selectedDataType === option.value}
                        onChange={(e) => setSelectedDataType(e.target.value)}
                        style={{ marginRight: '0px', cursor: 'pointer', width: '16px', height: '16px' }}
                      />
                      <IconComponent size={20} color={selectedDataType === option.value ? '#0284c7' : '#64748b'} />
                      <div>
                        <div style={{ fontWeight: '500', color: '#0f172a' }}>{option.label}</div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{option.desc}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '24px',
              marginTop: '24px',
              marginBottom: '24px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              border: '1px solid #e2e8f0'
            }}>
              <h2 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '16px' }}>
                Date Range
              </h2>
              <select value={dateRange} onChange={(event) => setDateRange(event.target.value)} style={{
                width: '100%', padding: '10px 12px', borderRadius: '8px',
                border: '1px solid #e2e8f0', color: '#334155',
              }}>
                <option value="all">All Time</option>
                <option value="7days">Last 7 Days</option>
                <option value="30days">Last 30 Days</option>
                <option value="custom">Custom Range</option>
              </select>
              {dateRange === 'custom' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '12px' }}>
                  <label style={{ fontSize: '12px', color: '#64748b' }}>
                    From
                    <input type="date" value={customStartDate} onChange={(event) => setCustomStartDate(event.target.value)} style={{ display: 'block', width: '100%', marginTop: '4px', padding: '8px', border: '1px solid #e2e8f0', borderRadius: '6px' }} />
                  </label>
                  <label style={{ fontSize: '12px', color: '#64748b' }}>
                    To
                    <input type="date" value={customEndDate} onChange={(event) => setCustomEndDate(event.target.value)} style={{ display: 'block', width: '100%', marginTop: '4px', padding: '8px', border: '1px solid #e2e8f0', borderRadius: '6px' }} />
                  </label>
                </div>
              )}
            </div>

            {/* Export Format Selection */}
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              border: '1px solid #e2e8f0'
            }}>
              <h2 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '16px' }}>
                Export Format
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                {[
                  { value: 'excel', label: 'Excel', icon: Sheet },
                  { value: 'pdf', label: 'PDF', icon: File },
                  { value: 'csv', label: 'CSV', icon: Database }
                ].map(format => {
                  const IconComponent = format.icon;
                  return (
                    <button
                      key={format.value}
                      onClick={() => setSelectedFormat(format.value)}
                      style={{
                        padding: '16px',
                        borderRadius: '8px',
                        border: selectedFormat === format.value ? '2px solid #0284c7' : '1px solid #e2e8f0',
                        backgroundColor: selectedFormat === format.value ? '#f0f9ff' : '#ffffff',
                        cursor: 'pointer',
                        fontWeight: selectedFormat === format.value ? '600' : '500',
                        color: selectedFormat === format.value ? '#0284c7' : '#64748b',
                        fontSize: '14px',
                        transition: 'all 0.2s',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <IconComponent size={24} color={selectedFormat === format.value ? '#0284c7' : '#94a3b8'} />
                      {format.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column - Preview & Export */}
          <div>
            {/* Data Preview */}
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: '24px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              border: '1px solid #e2e8f0'
            }}>
              <h2 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '16px' }}>
                Preview
              </h2>
              <div style={{
                maxHeight: '300px',
                overflowY: 'auto',
                backgroundColor: '#f8fafc',
                borderRadius: '8px',
                padding: '12px',
                fontSize: '12px',
                color: '#64748b'
              }}>
                {isReportLoading ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} />
                    Loading report data...
                  </div>
                ) : getFilteredData().length > 0 ? (
                  <div>
                    <div style={{ fontWeight: '600', color: '#0f172a', marginBottom: '8px' }}>
                      Total Records: {getFilteredData().length}
                    </div>
                    {getFilteredData().slice(0, 3).map((row, idx) => (
                      <div key={idx} style={{ marginBottom: '8px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
                        {Object.entries(row).map(([key, value]) => (
                          <div key={key} style={{ fontSize: '11px', lineHeight: '1.4' }}>
                            <strong>{key}:</strong> {String(value).substring(0, 40)}
                          </div>
                        ))}
                      </div>
                    ))}
                    {getFilteredData().length > 3 && (
                      <div style={{ color: '#94a3b8', fontSize: '11px', fontStyle: 'italic', marginTop: '8px' }}>
                        ... and {getFilteredData().length - 3} more records
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ color: '#94a3b8' }}>No data available</div>
                )}
              </div>
            </div>

            {/* Export Status & Button */}
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              border: '1px solid #e2e8f0'
            }}>
              {exportStatus && (
                <div style={{
                  padding: '12px',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  backgroundColor: exportStatus.includes('✅') ? '#f0fdf4' : '#fef2f2',
                  color: exportStatus.includes('✅') ? '#166534' : '#991b1b',
                  fontSize: '13px',
                  border: exportStatus.includes('✅') ? '1px solid #86efac' : '1px solid #fca5a5'
                }}>
                  {exportStatus}
                </div>
              )}
              <button
                onClick={handleExport}
                disabled={isLoading || isReportLoading || getFilteredData().length === 0}
                style={{
                  width: '100%',
                  padding: '14px',
                  backgroundColor: isLoading || isReportLoading || getFilteredData().length === 0 ? '#cbd5e1' : '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '600',
                  fontSize: '14px',
                  cursor: isLoading || isReportLoading || getFilteredData().length === 0 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                {isLoading ? (
                  <>
                    <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} color="#ffffff" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    Export as {selectedFormat.toUpperCase()}
                  </>
                )}
              </button>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: '#64748b', marginTop: '12px', marginBottom: 0 }}>
                <Lightbulb size={16} color="#64748b" style={{ flexShrink: 0, marginTop: '2px' }} />
                <p style={{ margin: 0 }}>
                  The report will be downloaded to your computer in {selectedFormat.toUpperCase()} format
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Info Cards */}
        <div style={{ marginTop: '32px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          {[
            { icon: Zap, title: 'Instant Export', desc: 'Export large datasets instantly', color: '#f59e0b' },
            { icon: Lock, title: 'Secure', desc: 'Your data is processed locally', color: '#10b981' },
            { icon: Smartphone, title: 'Format Flexible', desc: 'Excel, PDF, or CSV formats', color: '#6366f1' }
          ].map((card, idx) => {
            const IconComponent = card.icon;
            return (
              <div key={idx} style={{
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                padding: '20px',
                textAlign: 'center',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                border: '1px solid #e2e8f0'
              }}>
                <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'center' }}>
                  <IconComponent size={32} color={card.color} />
                </div>
                <h3 style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a', margin: '0 0 4px 0' }}>
                  {card.title}
                </h3>
                <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                  {card.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default ExportReport;