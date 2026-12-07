import React, { useState, useRef } from 'react';

import { RectificationFollowUpItem, RectificationStatus, SeverityLevel } from '../types';
import { SiteLogo } from './SiteLogo';
import { safeToLocaleDateString, safeFormatTime, getSafeNow } from '../utils/dateUtils';
import { useI18n } from '../i18n';

interface RectificationLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  projectCode?: string;
  contractor: string;
  consultant: string;
  inspectorName: string;
  items: RectificationFollowUpItem[];
  onUpdateItem: (updated: RectificationFollowUpItem) => void;
  onAddNewItem?: (item: RectificationFollowUpItem) => void;
}

export const RectificationLogModal: React.FC<RectificationLogModalProps> = ({
  isOpen,
  onClose,
  projectName,
  inspectorName,
  items,
  onUpdateItem,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(items[0]?.id || null);
  const [sliderPosition, setSliderPosition] = useState<number>(50);
  const afterFileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const filteredItems = items.filter((item) => {
    if (filterStatus === 'all') return true;
    return item.status === filterStatus;
  });

  const selectedItem = items.find((i) => i.id === selectedItemId) || items[0];

  const totalCount = items.length;
  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const inProgressCount = items.filter((i) => i.status === 'in_progress').length;
  const approvedCount = items.filter((i) => i.status === 'approved').length;
  const resolutionRate = totalCount > 0 ? Math.round((approvedCount / totalCount) * 100) : 100;

  const handleStatusChange = (newStatus: RectificationStatus) => {
    if (!selectedItem) return;
    const now = `${safeToLocaleDateString(getSafeNow(), language)} ${safeFormatTime(getSafeNow(), language)}`;
    const updated: RectificationFollowUpItem = {
      ...selectedItem,
      status: newStatus,
      verifiedByInspector: inspectorName,
      verifiedAtDate: newStatus === 'approved' ? now : selectedItem.verifiedAtDate,
      statusNotes:
        newStatus === 'approved'
          ? isAr
            ? `تم اعتماد إغلاق الملاحظة نظامياً بواسطة ${inspectorName} بعد التحقق الميداني من المعالجة.`
            : `Observation formally closed and approved by ${inspectorName} following site verification of rectification.`
          : selectedItem.statusNotes,
    };
    onUpdateItem(updated);
  };

  const handleAfterImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedItem) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        const updated: RectificationFollowUpItem = {
          ...selectedItem,
          afterImageUrl: event.target.result,
          status: selectedItem.status === 'pending' ? 'in_progress' : selectedItem.status,
        };
        onUpdateItem(updated);
      }
    };
    reader.readAsDataURL(file);
  };

  const getStatusBadge = (status: RectificationStatus) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            
            {isAr ? 'معتمد ومغلق نظاماً' : 'Approved & Closed'}
          </span>
        );
      case 'rectified':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
            
            {isAr ? 'تم التصحيح - بانتظار الفحص' : 'Rectified - Pending Review'}
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            
            {isAr ? 'جاري المعالجة الميدانية' : 'In Progress'}
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
            
            {isAr ? 'بانتظار الإجراء الفوري' : 'Action Required'}
          </span>
        );
    }
  };

  const getSeverityBadge = (sev: SeverityLevel) => {
    if (sev === 'critical') {
      return (
        <span className="px-2 py-0.5 rounded text-xs font-black bg-red-600 text-white">
          {isAr ? 'حرج (إيقاف الصب)' : 'Critical (Hold Pour)'}
        </span>
      );
    }
    if (sev === 'medium') {
      return (
        <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-500 text-white">
          {isAr ? 'متوسط' : 'Medium'}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-500 text-white">
        {isAr ? 'بسيط' : 'Minor'}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm overflow-y-auto print:p-0 print:bg-white">
      <div
        className="relative w-full max-w-7xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:border-none"
        dir={dir}
      >
        {/* Header with Approved Branding */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center gap-4">
            <div className="p-2 bg-slate-800 rounded-xl border border-slate-700">
              <SiteLogo size="md" variant="full" theme="dark" language={language} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold tracking-wide">
                  {isAr
                    ? 'سجل متابعة الملاحظات الإنشائية (قبل وبعد التصحيح)'
                    : 'Corrective Action & Rectification Tracking Log (Before / After)'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {isAr ? 'كود البناء السعودي SBC' : 'Saudi Building Code (SBC)'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {projectName} • {isAr ? 'المهندس المشرف:' : 'Supervising Engineer:'}{''}
                <strong className="text-emerald-400 font-bold">{inspectorName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-xs font-medium border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              title={isAr ? 'طباعة السجل الرسمي' : 'Print Official Log'}
            >
              
              {isAr ? 'طباعة السجل' : 'Print Log'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
              title={isAr ? 'إغلاق' : 'Close'}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        </div>

        {/* Status KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 px-6 py-3 bg-slate-50 border-b border-slate-200 text-xs">
          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <span className="text-slate-600 font-medium">{isAr ? 'إجمالي الملاحظات:' : 'Total Items:'}</span>
            <span className="font-bold text-slate-900 text-base">{totalCount}</span>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-rose-200 shadow-sm flex items-center justify-between">
            <span className="text-rose-700 font-medium flex items-center gap-1">
              
              {isAr ? 'بانتظار الإجراء:' : 'Pending:'}
            </span>
            <span className="font-bold text-rose-700 text-base">{pendingCount}</span>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-amber-200 shadow-sm flex items-center justify-between">
            <span className="text-amber-700 font-medium flex items-center gap-1">
              
              {isAr ? 'جاري المعالجة:' : 'In Progress:'}
            </span>
            <span className="font-bold text-amber-700 text-base">{inProgressCount}</span>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-emerald-200 shadow-sm flex items-center justify-between">
            <span className="text-emerald-700 font-medium flex items-center gap-1">
              
              {isAr ? 'معتمد ومغلق:' : 'Closed:'}
            </span>
            <span className="font-bold text-emerald-700 text-base">{approvedCount}</span>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-emerald-50 p-2.5 rounded-xl border border-emerald-300 shadow-sm flex items-center justify-between">
            <span className="text-emerald-900 font-bold">{isAr ? 'نسبة الإغلاق:' : 'Closure Rate:'}</span>
            <span className="font-black text-emerald-700 text-base">{resolutionRate}%</span>
          </div>
        </div>

        {/* Content Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Column 1: Items List */}
          <div className={`lg:col-span-4 ${isAr ? 'border-l' : 'border-r'} border-slate-200 flex flex-col bg-slate-50/50 overflow-y-auto max-h-[60vh] lg:max-h-none`}>
            <div className="p-3 border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-white">
              <button
                onClick={() => setFilterStatus('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  filterStatus === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {isAr ? `الكل (${items.length})` : `All (${items.length})`}
              </button>
              <button
                onClick={() => setFilterStatus('pending')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  filterStatus === 'pending'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                {isAr ? `بانتظار (${pendingCount})` : `Pending (${pendingCount})`}
              </button>
              <button
                onClick={() => setFilterStatus('in_progress')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  filterStatus === 'in_progress'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                }`}
              >
                {isAr ? `جاري (${inProgressCount})` : `Active (${inProgressCount})`}
              </button>
              <button
                onClick={() => setFilterStatus('approved')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  filterStatus === 'approved'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                {isAr ? `مغلق (${approvedCount})` : `Closed (${approvedCount})`}
              </button>
            </div>

            <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
              {filteredItems.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  {isAr ? 'لا توجد ملاحظات مطابقة للتصفية المختارة.' : 'No observations match the selected filter.'}
                </div>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = item.id === selectedItemId;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedItemId(item.id)}
                      className={`p-3 rounded-xl border transition cursor-pointer text-start ${
                        isSelected
                          ? 'bg-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
                          : 'bg-white hover:bg-slate-100/80 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5 gap-1">
                        <div className="flex items-center gap-1.5">
                          {getSeverityBadge(item.severity)}
                          <span className="text-[11px] font-bold text-slate-500">{item.findingId}</span>
                        </div>
                        {getStatusBadge(item.status)}
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                        {item.title}
                      </h4>

                      <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate max-w-[140px] text-emerald-800 font-medium">
                          {item.clauseNumber || item.sbcCodeReference}
                        </span>
                        <span className="text-slate-400">
                          {item.deadlineDate || item.timeframe}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 2: Interactive Before/After & Resolution Details */}
          {selectedItem ? (
            <div className="lg:col-span-8 p-6 overflow-y-auto bg-white flex flex-col space-y-6">
              {/* Title & Status Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                      {selectedItem.findingId}
                    </span>
                    {getSeverityBadge(selectedItem.severity)}
                    <span className="text-xs text-slate-500">{selectedItem.elementCategory}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {selectedItem.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-medium text-slate-600">
                    {isAr ? 'تغيير الحالة:' : 'Status:'}
                  </span>
                  <div className="flex rounded-lg border border-slate-200 overflow-hidden text-xs">
                    <button
                      onClick={() => handleStatusChange('pending')}
                      className={`px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                        selectedItem.status === 'pending'
                          ? 'bg-rose-600 text-white'
                          : 'bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {isAr ? 'بانتظار' : 'Pending'}
                    </button>
                    <button
                      onClick={() => handleStatusChange('in_progress')}
                      className={`px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                        selectedItem.status === 'in_progress'
                          ? 'bg-amber-600 text-white'
                          : 'bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {isAr ? 'جاري' : 'Active'}
                    </button>
                    <button
                      onClick={() => handleStatusChange('rectified')}
                      className={`px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                        selectedItem.status === 'rectified'
                          ? 'bg-blue-600 text-white'
                          : 'bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {isAr ? 'تم الإنجاز' : 'Rectified'}
                    </button>
                    <button
                      onClick={() => handleStatusChange('approved')}
                      className={`px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                        selectedItem.status === 'approved'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {isAr ? 'اعتماد وإغلاق ✓' : 'Approve & Close ✓'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Responsible Entity & Timeframe Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div className="flex items-start gap-2.5">
                  
                  <div>
                    <span className="text-slate-500 block">
                      {isAr ? 'الجهة المسؤولة عن التصحيح:' : 'Responsible Party:'}
                    </span>
                    <strong className="text-slate-900 font-bold text-sm block mt-0.5">
                      {selectedItem.responsibleParty}
                    </strong>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  
                  <div>
                    <span className="text-slate-500 block">
                      {isAr ? 'الإطار الزمني والمهلة المحددة:' : 'Target Timeframe:'}
                    </span>
                    <strong className="text-slate-900 font-bold text-sm block mt-0.5">
                      {selectedItem.timeframe}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Full SBC Statutory Clause Reference */}
              <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    
                    <h5 className="text-xs font-bold text-emerald-950">
                      {isAr
                        ? `السند النظامي بكود البناء السعودي: ${selectedItem.clauseNumber || selectedItem.sbcCodeReference}`
                        : `Governing Saudi Building Code Clause: ${selectedItem.clauseNumber || selectedItem.sbcCodeReference}`}
                    </h5>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    {isAr ? 'إلزامي نظاماً (Mandatory)' : 'Mandatory (SBC)'}
                  </span>
                </div>
                <p className="text-xs text-emerald-900 leading-relaxed font-serif">
                  {selectedItem.fullClauseText ||
                    (isAr
                      ? 'يجب التقيد بالحدود الدنيا والقصوى المعتمدة في كود المنشآت الخرسانية SBC 304 لضمان السلامة الإنشائية ومقاومة الحريق ومتانة العنصر.'
                      : 'Strict compliance with SBC 304 concrete construction tolerances and structural safety limits is mandatory prior to approval.')}
                </p>
              </div>

              {/* Interactive Before/After Visual Comparison */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                    
                    {isAr
                      ? 'المقارنة البصرية الميدانية (قبل المعالجة ⟷ بعد المعالجة)'
                      : 'Interactive Visual Comparison (Before ⟷ After Rectification)'}
                  </h4>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      ref={afterFileInputRef}
                      onChange={handleAfterImageUpload}
                      accept="image/*"
                      className="hidden"
                    />
                    <button
                      onClick={() => afterFileInputRef.current?.click()}
                      className="px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition flex items-center gap-1 cursor-pointer"
                    >
                      
                      {isAr ? 'رفع صورة الإنجاز (بعد التصحيح)' : 'Upload After-Rectification Photo'}
                    </button>
                  </div>
                </div>

                {/* Slider Component */}
                <div className="relative h-64 sm:h-80 w-full rounded-xl overflow-hidden border border-slate-300 bg-slate-900 select-none shadow-inner" dir="ltr">
                  <img
                    src={selectedItem.afterImageUrl || selectedItem.beforeImageUrl}
                    alt={isAr ? 'بعد التصحيح' : 'After Rectification'}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 bg-emerald-700/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow backdrop-blur-sm z-10">
                    {isAr ? 'بعد المعالجة والتصحيح' : 'After Rectification'}
                  </div>

                  <div
                    className="absolute inset-y-0 right-0 overflow-hidden"
                    style={{ width: `${100 - sliderPosition}%` }}
                  >
                    <img
                      src={selectedItem.beforeImageUrl}
                      alt={isAr ? 'قبل التصحيح' : 'Before Rectification'}
                      className="absolute inset-0 h-full object-cover max-w-none"
                      style={{
                        width: '100%',
                        right: 0,
                      }}
                    />
                    <div className="absolute top-3 right-3 bg-rose-700/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow backdrop-blur-sm z-10">
                      {isAr ? 'قبل التصحيح (المخالفة الأصلية)' : 'Before (Original Defect)'}
                    </div>
                  </div>

                  <div
                    className="absolute inset-y-0 w-1 bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)] cursor-ew-resize z-20"
                    style={{ right: `${100 - sliderPosition}%` }}
                  >
                    
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={sliderPosition}
                    onChange={(e) => setSliderPosition(Number(e.target.value))}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
                  />
                </div>
                <p className="text-[11px] text-slate-400 text-center">
                  {isAr
                    ? 'اسحب المقبض يميناً ويساراً للمقارنة التفاعلية الفورية بين حالة الموقع قبل وبعد إنجاز أعمال التصحيح.'
                    : 'Drag the handle left or right to compare site conditions before and after corrective work.'}
                </p>
              </div>

              {/* Action Method & Steps */}
              <div className="space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <h5 className="text-xs font-bold text-slate-800">
                  {isAr ? 'طريقة وخطوات المعالجة الهندسية المعتمدة:' : 'Corrective Action Plan & Execution Steps:'}
                </h5>
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  {selectedItem.actionMethod}
                </p>
                {selectedItem.actionSteps && selectedItem.actionSteps.length > 0 && (
                  <ul className="space-y-1.5 mt-2">
                    {selectedItem.actionSteps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Inspector Certification & Closing Notes */}
              <div className="p-4 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-400 block">
                    {isAr ? 'اعتماد مهندس الإشراف والمطابقة:' : 'Supervising Engineer Verification:'}
                  </span>
                  <div className="flex items-center gap-2">
                    
                    <strong className="text-sm font-bold text-white">
                      {selectedItem.verifiedByInspector || inspectorName}
                    </strong>
                  </div>
                  <p className="text-xs text-slate-300">
                    {isAr ? 'تاريخ التحقق:' : 'Verification Date:'}{''}
                    {selectedItem.verifiedAtDate || (isAr ? 'قيد المتابعة الميدانية المستمرة' : 'Ongoing Field Follow-Up')}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedItem.status === 'approved' ? (
                    <div className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold text-xs flex items-center gap-2 shadow">
                      
                      {isAr ? 'مغلق ومطابق لنظام كود SBC' : 'Closed & SBC Compliant'}
                    </div>
                  ) : (
                    <button
                      onClick={() => handleStatusChange('approved')}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-lg transition flex items-center gap-2 shadow cursor-pointer"
                    >
                      
                      {isAr ? 'اعتماد الإغلاق الميداني الآن' : 'Approve & Close Finding'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-8 p-12 text-center text-slate-400 flex flex-col items-center justify-center">
              
              <p className="text-sm font-semibold">
                {isAr
                  ? 'الرجاء اختيار ملاحظة من القائمة لعرض سجل المتابعة والمقارنة قبل وبعد'
                  : 'Select an observation from the list to view its corrective action log.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
