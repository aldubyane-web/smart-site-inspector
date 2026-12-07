import React, { useState } from 'react';

import { ProjectFile } from '../types';
import { safeTodayDateString } from '../utils/dateUtils';
import { SiteLogo } from './SiteLogo';
import { useI18n } from '../i18n';

interface ProjectFilesManagerProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectFile[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (newProject: ProjectFile) => void;
  onOpenRectificationLog: (projectId: string) => void;
}

export const ProjectFilesManager: React.FC<ProjectFilesManagerProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onOpenRectificationLog,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  const [selectedProjId, setSelectedProjId] = useState<string>(activeProjectId);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);

  const [newName, setNewName] = useState<string>('');
  const [newCode, setNewCode] = useState<string>('PRJ-' + Math.floor(1000 + Math.random() * 9000));
  const [newEntity, setNewEntity] = useState<string>(isAr ? 'الجهة المالكة للمشروع' : 'Project Owner / Client');
  const [newLocation, setNewLocation] = useState<string>(isAr ? 'المدينة المنورة - المملكة العربية السعودية' : 'Al Madinah Al Munawwarah, KSA');
  const [newContractor, setNewContractor] = useState<string>('');
  const [newInspector, setNewInspector] = useState<string>(isAr ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Hulaiel Al-Dubyane');
  const [newPermit, setNewPermit] = useState<string>('BLD-2026-' + Math.floor(10000 + Math.random() * 90000));
  const [newStage, setNewStage] = useState<string>(isAr ? 'استلام حديد تسليح وقوالب الأعمدة قبل الصب' : 'Column Rebar & Formwork Inspection Prior to Pouring');

  if (!isOpen) return null;

  const currentProject = projects.find((p) => p.id === selectedProjId) || projects[0];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newProject: ProjectFile = {
      id: 'proj-' + Date.now(),
      name: newName,
      projectCode: newCode,
      companyOrEntity: newEntity,
      location: newLocation,
      contractor: newContractor,
      consultant: '',
      inspectorName: newInspector,
      permitNumber: newPermit,
      stage: newStage,
      statusClassification: 'in_progress',
      complianceScore: 100,
      activeBlueprintUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80',
      activeBlueprintTitle: isAr ? 'لوحة إنشائية تنفيذية معتمدة' : 'Approved Structural Execution Drawing',
      inspectionsCount: 0,
      openFindingsCount: 0,
      resolvedFindingsCount: 0,
      createdAt: safeTodayDateString(),
      lastUpdated: safeTodayDateString(),
      inspectionHistory: [],
      rectificationLog: [],
    };

    onCreateProject(newProject);
    setSelectedProjId(newProject.id);
    setIsCreatingNew(false);
  };

  const getStatusBadge = (classification: ProjectFile['statusClassification'], score: number) => {
    if (classification === 'fully_compliant' || score >= 90) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
          
          {isAr ? `مطابق ومعتمد كلياً (${score}%)` : `Compliant & Approved (${score}%)`}
        </span>
      );
    }
    if (classification === 'conditional' || (score >= 60 && score < 90)) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
          
          {isAr ? `متوافق جزئياً مع شروط (${score}%)` : `Conditional Compliance (${score}%)`}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
        
        {isAr ? `غير مطابق - إيقاف فوري (${score}%)` : `Non-Compliant - Hold Work (${score}%)`}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div
        className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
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
                  {isAr ? 'إدارة ملفات المشاريع الهندسية المستقلة' : 'Engineering Project Dossiers Manager'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {projects.length} {isAr ? 'مشاريع مسجلة' : 'Projects'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {isAr
                  ? 'فصل ملفات المشاريع ومخططاتها وفحوصاتها وسجلات المتابعة لكل مشروع على حدة'
                  : 'Isolated project folders, approved blueprints, site inspections, and corrective logs'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreatingNew(!isCreatingNew)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer"
            >
              
              {isCreatingNew
                ? (isAr ? 'إلغاء الإنشاء' : 'Cancel')
                : (isAr ? 'إنشاء ملف مشروع جديد' : 'New Project Dossier')}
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

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Projects Sidebar List */}
          <div className={`lg:col-span-4 ${isAr ? 'border-l' : 'border-r'} border-slate-200 bg-slate-50/70 p-4 space-y-3 overflow-y-auto max-h-[50vh] lg:max-h-none`}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1 px-1">
              <span>{isAr ? 'قائمة ملفات المشاريع' : 'Project Files List'}</span>
              <span>{isAr ? 'المشروع النشط مؤشر بـ ✓' : 'Active marked with ✓'}</span>
            </div>

            {projects.map((proj) => {
              const isSelected = proj.id === selectedProjId;
              const isActive = proj.id === activeProjectId;
              return (
                <div
                  key={proj.id}
                  onClick={() => {
                    setSelectedProjId(proj.id);
                    setIsCreatingNew(false);
                  }}
                  className={`p-3.5 rounded-xl border transition cursor-pointer text-start ${
                    isSelected
                      ? 'bg-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
                      : 'bg-white hover:bg-slate-100/90 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      
                      <span className="text-xs font-mono font-bold text-slate-500">{proj.projectCode}</span>
                    </div>
                    {isActive && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white flex items-center gap-1">
                        
                        {isAr ? 'النشط حالياً' : 'Active'}
                      </span>
                    )}
                  </div>

                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {proj.name}
                  </h4>

                  <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                    
                    {proj.location}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-700">
                      {isAr ? `مطابقة: ${proj.complianceScore}%` : `Compliance: ${proj.complianceScore}%`}
                    </span>
                    <span className="text-slate-400 font-medium">
                      {isAr ? `ملاحظات: ${proj.openFindingsCount} مفتوحة` : `Open: ${proj.openFindingsCount}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Pane */}
          <div className="lg:col-span-8 p-6 overflow-y-auto bg-white flex flex-col">
            {isCreatingNew ? (
              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div className="pb-3 border-b border-slate-200">
                  <h3 className="text-base font-bold text-slate-900">
                    {isAr ? 'إنشاء ملف مشروع هندسي جديد' : 'Create New Project Dossier'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isAr
                      ? 'قم بتعبئة بيانات المشروع لربط كافة الفحوصات والمخططات الهندسية به'
                      : 'Enter project metadata to organize all inspections, blueprints, and logs'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-bold text-slate-700">
                      {isAr ? 'اسم المشروع الكامل *' : 'Full Project Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={isAr ? 'مثال: مشروع مجمع الفلل السكنية - حي الملقا' : 'e.g., Commercial Tower Development - Riyadh'}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'كود المشروع الداخلي' : 'Project Code'}</label>
                    <input
                      type="text"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'رقم رخصة البناء (بلدي)' : 'Building Permit No.'}</label>
                    <input
                      type="text"
                      value={newPermit}
                      onChange={(e) => setNewPermit(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'الجهة المالكة أو المستفيدة' : 'Owner / Client Entity'}</label>
                    <input
                      type="text"
                      value={newEntity}
                      onChange={(e) => setNewEntity(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'الموقع الجغرافي / المدينة' : 'Geographic Location / City'}</label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المقاول الرئيسي المعتمد' : 'Executing Contractor'}</label>
                    <input
                      type="text"
                      value={newContractor}
                      onChange={(e) => setNewContractor(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المرجع القياسي المعتمد' : 'Governing Standard'}</label>
                    <input
                      type="text"
                      value={isAr ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                      readOnly
                      className="w-full px-3 py-2 border border-emerald-300 bg-emerald-50/60 font-bold text-emerald-800 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المهندس الفاحص المشرف (المسؤول)' : 'Supervising Site Inspector'}</label>
                    <input
                      type="text"
                      value={newInspector}
                      onChange={(e) => setNewInspector(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs font-bold text-emerald-900 bg-emerald-50/50"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المرحلة الإنشائية الحالية' : 'Current Construction Stage'}</label>
                    <input
                      type="text"
                      value={newStage}
                      onChange={(e) => setNewStage(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsCreatingNew(false)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer"
                  >
                    
                    {isAr ? 'حفظ واعتماد ملف المشروع' : 'Save Project Dossier'}
                  </button>
                </div>
              </form>
            ) : currentProject ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                        {currentProject.projectCode}
                      </span>
                      {getStatusBadge(currentProject.statusClassification, currentProject.complianceScore)}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 leading-snug">
                      {currentProject.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentProject.id === activeProjectId ? (
                      <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1.5">
                        
                        {isAr ? 'هذا هو المشروع النشط حالياً' : 'Currently Active Project'}
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          onSelectProject(currentProject.id);
                          onClose();
                        }}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer"
                      >
                        
                        {isAr ? 'تعيين كمشروع نشط في الفاحص' : 'Set as Active Project'}
                      </button>
                    )}
                  </div>
                </div>

                {/* KPI Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'نسبة المطابقة:' : 'Compliance Rate:'}</span>
                    <strong className="text-lg font-black text-emerald-700 block mt-0.5">
                      {currentProject.complianceScore}%
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'الملاحظات المفتوحة:' : 'Open Findings:'}</span>
                    <strong className="text-lg font-black text-rose-700 block mt-0.5">
                      {currentProject.openFindingsCount}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'الملاحظات المصححة:' : 'Resolved Findings:'}</span>
                    <strong className="text-lg font-black text-emerald-600 block mt-0.5">
                      {currentProject.resolvedFindingsCount}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'الفحوصات المنفذة:' : 'Inspections Logged:'}</span>
                    <strong className="text-lg font-black text-slate-800 block mt-0.5">
                      {currentProject.inspectionsCount || 1}
                    </strong>
                  </div>
                </div>

                {/* Project Metadata Card */}
                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200 space-y-3 text-xs">
                  <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                    
                    {isAr ? 'بيانات التعاقد والرخص الهندسية للمشروع' : 'Contract & Licensing Information'}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'رقم رخصة البناء (بلدي):' : 'Building Permit No.:'}</span>
                      <span className="font-bold text-slate-800 font-mono">{currentProject.permitNumber}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'الموقع الميداني:' : 'Site Location:'}</span>
                      <span className="font-bold text-slate-800">{currentProject.location}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'المقاول الرئيسي:' : 'Contractor:'}</span>
                      <span className="font-bold text-slate-800">{currentProject.contractor || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'المرجع القياسي المعتمد:' : 'Governing Standard:'}</span>
                      <span className="font-bold text-emerald-800">{isAr ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-400 block">{isAr ? 'المهندس المشرف المعتمد:' : 'Supervising Engineer:'}</span>
                      <span className="font-bold text-emerald-800 text-sm">{currentProject.inspectorName}</span>
                    </div>
                  </div>
                </div>

                {/* Active Blueprint */}
                <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      
                      {isAr ? 'المخطط التنفيذي المربوط بالمشروع (Active Blueprint)' : 'Linked Project Execution Blueprint'}
                    </h4>
                    <span className="text-[11px] text-slate-400">{isAr ? 'معتمد للصب' : 'Approved for Execution'}</span>
                  </div>

                  <p className="text-xs text-slate-600 font-medium">
                    {currentProject.activeBlueprintTitle || (isAr ? 'لوحة تسليح العناصر الإنشائية' : 'Structural Reinforcement Sheet')}
                  </p>

                  {currentProject.activeBlueprintUrl && (
                    <div className="relative h-36 rounded-lg overflow-hidden border border-slate-300 mt-2 group">
                      <img
                        src={currentProject.activeBlueprintUrl}
                        alt={isAr ? 'المخطط التنفيذي' : 'Execution Blueprint'}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                        <span className="px-3 py-1 bg-white/90 text-slate-900 text-xs font-bold rounded shadow">
                          {isAr ? 'لوحة المخطط التنفيذي S-04' : 'Execution Sheet S-04'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => {
                      onSelectProject(currentProject.id);
                      onClose();
                    }}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow cursor-pointer"
                  >
                    
                    {isAr ? 'فتح فاحص الموقع للمشروع' : 'Open Site Inspector for Project'}
                  </button>

                  <button
                    onClick={() => onOpenRectificationLog(currentProject.id)}
                    className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer"
                  >
                    
                    {isAr
                      ? `سجل متابعة الملاحظات قبل وبعد (${currentProject.rectificationLog?.length || 0})`
                      : `Corrective Action Log (${currentProject.rectificationLog?.length || 0})`}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
