'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Shield, Upload, AlertTriangle, CheckCircle, Activity, Globe, Server, Wifi, Trash2, RefreshCw } from 'lucide-react';
import { netsightAnalyze, netsightListReports, netsightGetReport, netsightDeleteReport } from '@/lib/api';

export function NetSightPanel() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [selectedReport, setSelectedReport] = useState<any>(null);

  useEffect(() => { loadReports(); }, []);

  const loadReports = async () => {
    try { const res = await netsightListReports(); setReports(res.reports || []); }
    catch { /* ignore */ }
  };

  const handleFile = async (file: File) => {
    if (!file.name.endsWith('.pcap') && !file.name.endsWith('.cap') && !file.name.endsWith('.pcapng')) {
      setError('Please upload a PCAP, CAP, or PCAPNG file');
      return;
    }
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await netsightAnalyze(file);
      setResult(res);
      await loadReports();
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleViewReport = async (id: string) => {
    try { const res = await netsightGetReport(id); setSelectedReport(res); setResult(null); }
    catch { /* ignore */ }
  };

  const handleDeleteReport = async (id: string) => {
    try { await netsightDeleteReport(id); await loadReports(); if (selectedReport?.id === id) setSelectedReport(null); }
    catch { /* ignore */ }
  };

  const severityColor = (s: string) => {
    switch (s) {
      case 'critical': return 'text-red-400';
      case 'high': return 'text-orange-400';
      case 'medium': return 'text-yellow-400';
      case 'low': return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  const display = result || selectedReport;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX NetSight</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Personal network forensics — analyze PCAP files for threats, devices, and anomalies
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-emerald-400" />
          <span className="text-[10px] font-mono text-emerald-400">No Hardware Needed</span>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Upload PCAP</h3>
            <label className="block border-2 border-dashed border-white/[0.08] rounded-lg p-6 text-center cursor-pointer hover:border-white/[0.15] transition-colors">
              <Upload size={24} className="mx-auto text-gray-600 mb-2" />
              <p className="text-[10px] font-mono text-gray-500">Drop a PCAP file or click to browse</p>
              <p className="text-[8px] font-mono text-gray-600 mt-1">.pcap .cap .pcapng</p>
              <input type="file" accept=".pcap,.cap,.pcapng,.pcapng" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            </label>
            {loading && (
              <div className="flex items-center gap-2 text-[10px] font-mono text-gray-400 mt-2">
                <motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg> Analyzing packets...
              </div>
            )}
          </div>

          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Previous Reports</h3>
              <button onClick={loadReports}><RefreshCw size={12} className="text-gray-500 hover:text-gray-300" /></button>
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {reports.length === 0 ? (
                <p className="text-[8px] font-mono text-gray-600 text-center py-4">No reports yet</p>
              ) : (
                reports.map((r: any) => (
                  <div key={r.id} onClick={() => handleViewReport(r.id)}
                    className="flex items-center justify-between p-2 rounded cursor-pointer hover:bg-white/[0.02]">
                    <div className="flex items-center gap-2 min-w-0">
                      <Activity size={10} className="text-gray-500 shrink-0" />
                      <span className="text-[8px] font-mono text-gray-400 truncate">{r.fileName}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`text-[7px] font-mono ${r.riskScore >= 50 ? 'text-red-400' : 'text-gray-500'}`}>{r.totalPackets}pkt</span>
                      <button onClick={e => { e.stopPropagation(); handleDeleteReport(r.id); }} className="text-gray-600 hover:text-red-400"><Trash2 size={10} /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {display ? (
            <>
              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Analysis Results</h3>
                  <div className={`text-[9px] font-mono px-2 py-0.5 rounded border ${display.riskScore >= 70 ? 'text-red-400 border-red-500/20 bg-red-500/10' : display.riskScore >= 40 ? 'text-orange-400 border-orange-500/20 bg-orange-500/10' : 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10'}`}>
                    Risk: {display.riskScore}/100
                  </div>
                </div>
                <p className="text-[8px] font-mono text-gray-400 mb-3">{display.summary}</p>
                <div className="grid grid-cols-4 gap-3 mb-3">
                  {[
                    { label: 'Packets', value: display.totalPackets },
                    { label: 'Devices', value: display.devices?.length || 0 },
                    { label: 'Connections', value: display.connections?.length || 0 },
                    { label: 'Threats', value: display.threats?.length || 0 },
                  ].map(s => (
                    <div key={s.label} className="bg-white/[0.03] rounded p-2 text-center">
                      <p className="text-[8px] font-mono text-gray-500">{s.label}</p>
                      <p className="text-[14px] font-mono text-white/90">{s.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {display.threats?.length > 0 && (
                <div className="bg-white/[0.02] border border-red-500/10 rounded-lg p-4">
                  <h3 className="text-[9px] font-mono text-red-400 uppercase tracking-wider mb-2">Threats Detected</h3>
                  <div className="space-y-1.5">
                    {display.threats.map((t: any, i: number) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded bg-red-500/[0.03]">
                        <AlertTriangle size={12} className={`mt-0.5 shrink-0 ${t.severity === 'critical' ? 'text-red-400' : 'text-orange-400'}`} />
                        <div>
                          <span className={`text-[9px] font-mono ${severityColor(t.severity)}`}>[{t.severity.toUpperCase()}]</span>
                          <span className="text-[9px] font-mono text-gray-300 ml-1">{t.type}</span>
                          <p className="text-[8px] font-mono text-gray-500">{t.description}</p>
                          <p className="text-[7px] font-mono text-gray-600">{t.evidence}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {display.devices?.length > 0 && (
                <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                  <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Devices ({display.devices.length})</h3>
                  <div className="space-y-1">
                    {display.devices.map((d: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-[8px] font-mono p-1.5 rounded hover:bg-white/[0.02]">
                        <div className="flex items-center gap-2">
                          <Server size={10} className="text-gray-500" />
                          <span className="text-gray-300">{d.ip}</span>
                          <span className="text-gray-600">{d.mac}</span>
                          {d.vendor !== 'Unknown' && <span className="text-gray-500">{d.vendor}</span>}
                        </div>
                        <span className="text-gray-500">{d.packets} packets</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
              <Wifi size={32} className="mx-auto text-gray-600 mb-3" />
              <p className="text-[11px] font-mono text-gray-500">Upload a PCAP file to analyze network traffic</p>
              <p className="text-[8px] font-mono text-gray-600 mt-2">Capture traffic with tcpdump, Wireshark, or your router</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
