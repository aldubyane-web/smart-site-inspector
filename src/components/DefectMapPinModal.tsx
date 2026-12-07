import React, { useState } from 'react';

import { useI18n } from '../i18n';
import { Finding, MapViewMode } from '../types';
import { getMapUrlsForMode, buildBarcodeQrUrl } from '../services/mapService';

interface DefectMapPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  finding: Finding | null;
  siteLatitude?: number;
  siteLongitude?: number;
  onSaveFindingLocation: (findingId: string, locationData: NonNullable<Finding['mapLocation']>) => void;
}

export const DefectMapPinModal: React.FC<DefectMapPinModalProps> = ({
  isOpen,
  onClose,
  finding,
  siteLatitude = 24.5532,
  siteLongitude = 39.7051,
  onSaveFindingLocation,
}) => {
  const { language, dir } = useI18n();

  const [axisGrid, setAxisGrid] = useState<string>(
    finding?.mapLocation?.axisGrid ||
      (language === 'ar' ? 'محور C-3 / عمود رقم 5' : 'Axis C-3 / Column #5')
  );
  const [floorLevel, setFloorLevel] = useState<string>(
    finding?.mapLocation?.floorLevel ||
      (language === 'ar' ? 'الدور الأرضي (منسوب +0.60م)' : 'Ground Floor (Level +0.60m)')
  );
  const [sectorZone, setSectorZone] = useState<string>(
    finding?.mapLocation?.sectorZone ||
      (language === 'ar' ? 'المطار الثاني — القطاع الشمالي الشرقي B' : 'Terminal 2 — Northeast Sector B')
  );
  const [lat, setLat] = useState<number>(finding?.mapLocation?.latitude || siteLatitude);
  const [lng, setLng] = useState<number>(finding?.mapLocation?.longitude || siteLongitude);
  const [previewMode, setPreviewMode] = useState<MapViewMode>('satellite');
  const [previewZoom, setPreviewZoom] = useState<number>(17);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  if (!isOpen || !finding) return null;

  const isRoadmap = previewMode === 'roadmap' || previewMode === 'standard';
  const mapPreview = getMapUrlsForMode(lat, lng, previewZoom, previewMode, true);
  const qrUrl = buildBarcodeQrUrl({
    id: finding.id,
    barcodeCode: `BC-${finding.id}`,
    title: finding.title,
    latitude: lat,
    longitude: lng,
  });

  const handleAcquireCurrentGps = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError(
        language === 'ar'
          ? 'خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك'
          : 'Geolocation is not supported in your browser'
      );
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Math.round(pos.coords.latitude * 100000) / 100000);
        setLng(Math.round(pos.coords.longitude * 100000) / 100000);
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setLocationError(
          language === 'ar'
            ? 'تعذّر جلب إحداثيات GPS. تأكد من تفعيل صلاحية الموقع.'
            : 'Unable to retrieve GPS coordinates. Check location permission.'
        );
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleSave = () => {
    onSaveFindingLocation(finding.id, {
      latitude: lat,
      longitude: lng,
      axisGrid: axisGrid.trim(),
      floorLevel: floorLevel.trim(),
      sectorZone: sectorZone.trim(),
      pinnedAt: new Date().toISOString(),
      gpsAccuracyMeters: 2.5,
    });
    onClose();
  };

  const floorPresets =
    language === 'ar'
      ? ['القواعد والرقاب', 'الدور الأرضي', 'الميزانين', 'الدور الأول', 'صالة المطار الثاني', 'الملحق والسطح']
      : ['Foundations', 'Ground Floor', 'Mezzanine', 'First Floor', 'Terminal 2 Hall', 'Roof Level'];

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#090f1d] border border-cyan-500/40 rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col relative animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#0d172c] via-[#0b2138] to-[#0d172c] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {language === 'ar' ? 'ربط بيانات الخرائط والباركود' : 'Map & Barcode Integration'}
                </span>
                <span className="text-slate-500 text-xs">•</span>
                <span className="text-slate-400 text-xs font-mono">{finding.id}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white font-serif tracking-tight">
                {language === 'ar' ? 'تحديد موقع وإحداثيات نقطة الملاحظة' : 'Pin Defect Location & Barcode Coords'}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700"
            title={language === 'ar' ? 'إغلاق' : 'Close'}
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Body Form */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar">
          {/* Finding Reference Badge + Scannable QR */}
          <div className="p-3 rounded-2xl bg-[#0b1325] border border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 mt-0.5 border ${
                  finding.severity === 'critical'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                }`}
              >
                {finding.id}
              </span>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-white leading-relaxed truncate">{finding.title}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">{finding.sbcCodeReference}</p>
              </div>
            </div>
            <div className="w-12 h-12 rounded-lg bg-white p-0.5 border border-emerald-400/50 shrink-0">
              <img src={qrUrl} alt={`QR ${finding.id}`} className="w-full h-full object-contain" />
            </div>
          </div>

          {locationError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                
                <span>{locationError}</span>
              </div>
              <button
                type="button"
                onClick={() => setLocationError(null)}
                className="text-rose-300 hover:text-white cursor-pointer"
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>
          )}

          {/* Live HD Satellite ↔ Roadmap/Streets Interactive Preview */}
          <div className="relative rounded-2xl bg-slate-950 border border-cyan-500/35 h-56 overflow-hidden flex items-center justify-center">
            <img
              src={mapPreview.baseUrl}
              alt={language === 'ar' ? mapPreview.provider : mapPreview.providerEn}
              className="absolute inset-0 w-full h-full object-cover"
            />
            {mapPreview.overlayUrl && (
              <img
                src={mapPreview.overlayUrl}
                alt="Roads overlay"
                className="absolute inset-0 w-full h-full object-cover opacity-70 pointer-events-none"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#090f1d]/80 via-transparent to-[#090f1d]/40 pointer-events-none" />

            {/* Fast Toggle Satellite ↔ Roadmap + Zoom Controls */}
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewMode((m) => (m === 'roadmap' || m === 'standard' ? 'satellite' : 'roadmap'))}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black shadow-lg border cursor-pointer ${
                  isRoadmap
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-emerald-500 text-slate-950 border-emerald-300'
                }`}
              >
                {isRoadmap ? (
                  <>
                    
                    <span>{language === 'ar' ? 'أقمار صناعية' : 'Satellite'}</span>
                  </>
                ) : (
                  <>
                    
                    <span>{language === 'ar' ? 'طرق وملاحة' : 'Roadmap'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(20, z + 1))}
                className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 text-cyan-300 border border-cyan-500/40 cursor-pointer"
                title={language === 'ar' ? 'تكبير HD' : 'HD Zoom In'}
              >
                <span className="text-sm leading-none font-bold">+</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(13, z - 1))}
                className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 text-cyan-300 border border-cyan-500/40 cursor-pointer"
                title={language === 'ar' ? 'تصغير' : 'Zoom Out'}
              >
                <span className="text-sm leading-none font-bold">−</span>
              </button>
            </div>

            {/* Central Defect Barcode Pin */}
            <div className="relative z-10 flex flex-col items-center pointer-events-none">
              <div className="px-3 py-1 rounded-full bg-rose-600 text-white text-[11px] font-black shadow-lg flex items-center gap-1 border border-rose-300">
                
                <span>BC-{finding.id}</span>
              </div>
              <div className="w-3 h-3 bg-rose-500 rotate-45 -mt-1.5 shadow-md" />
            </div>

            {/* Telemetry Overlay */}
            <div className="absolute bottom-2.5 right-2.5 left-2.5 z-20 flex items-center justify-between text-[11px] font-mono text-cyan-300 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-cyan-500/35">
              <span className="flex items-center gap-1">
                
                <span>{lat.toFixed(5)}°N, {lng.toFixed(5)}°E</span>
              </span>
              <span className="text-emerald-300">
                {language === 'ar' ? `HD ${previewZoom}× • دقة ±2.5م` : `HD ${previewZoom}× • ±2.5m`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleAcquireCurrentGps}
              className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-950/90 hover:bg-cyan-900 text-cyan-200 border border-cyan-500/40 text-xs font-bold transition-all cursor-pointer"
            >
              
              <span>{language === 'ar' ? 'موقعي (GPS)' : 'My GPS'}</span>
            </button>
          </div>

          {/* Form Fields: Grid Axis, Floor, Sector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                
                <span>{language === 'ar' ? 'المحور الإنشائي / العنصر:' : 'Structural Grid / Axis:'}</span>
              </label>
              <input
                type="text"
                value={axisGrid}
                onChange={(e) => setAxisGrid(e.target.value)}
                placeholder={language === 'ar' ? 'مثال: محور C-3 / عمود 5' : 'e.g. Axis C-3 / Column 5'}
                className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-3 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                
                <span>{language === 'ar' ? 'الدور / المنسوب:' : 'Floor / Level:'}</span>
              </label>
              <input
                type="text"
                value={floorLevel}
                onChange={(e) => setFloorLevel(e.target.value)}
                placeholder={language === 'ar' ? 'مثال: الدور الأرضي / منسوب +0.60م' : 'e.g. Ground Floor / +0.60m'}
                className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-3 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1">
              
              <span>{language === 'ar' ? 'القطاع والواجهة الميدانية:' : 'Sector / Facade Zone:'}</span>
            </label>
            <input
              type="text"
              value={sectorZone}
              onChange={(e) => setSectorZone(e.target.value)}
              placeholder={language === 'ar' ? 'مثال: المطار الثاني - القطاع B' : 'e.g. Terminal 2 - Sector B'}
              className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-3 focus:outline-none focus:border-cyan-400"
            />
          </div>

          {/* Quick presets for floor */}
          <div className="flex flex-wrap gap-1.5 pt-1 items-center">
            <span className="text-[11px] text-slate-400 font-bold">
              {language === 'ar' ? 'اختيار سريع للدور:' : 'Quick Floor Preset:'}
            </span>
            {floorPresets.map((lvl, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setFloorLevel(lvl)}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold border border-slate-700 cursor-pointer"
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-[#080d1a] border-t border-slate-800 flex items-center justify-between gap-2">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            
            <span>
              {language === 'ar'
                ? 'سيتم تثبيت الموقع الجغرافي وإحداثيات الباركود وتصديرها في التقرير الرسمي'
                : 'Location & barcode coordinates will be pinned and included in the official PDF report'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-xs shadow-lg shadow-cyan-500/20 cursor-pointer active:scale-95 transition-all shrink-0"
          >
            
            <span>{language === 'ar' ? 'حفظ وتثبيت الموقع' : 'Save Location'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
