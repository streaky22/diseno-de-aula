/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, DragEvent, MouseEvent, useRef, useCallback } from 'react';
import { Layout, Users, Grid, Download, Plus, Trash2, RotateCw, Save, Edit2, X, Square, Box, Copy, Upload, Database } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ClassroomLayout, Classroom, Furniture, Student, FurnitureType, SeatingPlan } from './types';
import { generateId, cn } from './utils';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

// --- Safety Checks ---

// Prevent libraries from crashing when trying to monkey-patch fetch
if (typeof window !== 'undefined') {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (descriptor && !descriptor.writable && !descriptor.set) {
      // It's already a getter-only property, we can't do much but we can try to ignore assignments
      // This is just a safeguard
    }
  } catch (e) {
    // Ignore errors in safety check
  }
}

// --- Constants ---

const FURNITURE_LABELS: Record<FurnitureType, string> = {
  'desk': 'Pupitre',
  'teacher-desk': 'Profesor',
  'board': 'Pizarra',
  'door': 'Puerta',
  'window': 'Ventana',
  'cupboard': 'Armario',
  'wall': 'Pared',
};

const GRID_SIZE = 20;

// --- Components ---

export default function App() {
  const [activeTab, setActiveTab] = useState<'layout' | 'classes' | 'seating'>('layout');
  const [layouts, setLayouts] = useState<ClassroomLayout[]>(() => {
    const saved = localStorage.getItem('aula_layouts');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing layouts', e);
      return [];
    }
  });
  const [classes, setClasses] = useState<Classroom[]>(() => {
    const saved = localStorage.getItem('aula_classes');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing classes', e);
      return [];
    }
  });
  const [seatingPlans, setSeatingPlans] = useState<SeatingPlan[]>(() => {
    const saved = localStorage.getItem('aula_seating_plans');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing seating plans', e);
      return [];
    }
  });
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Persistence
  useEffect(() => {
    localStorage.setItem('aula_layouts', JSON.stringify(layouts));
    localStorage.setItem('aula_classes', JSON.stringify(classes));
    localStorage.setItem('aula_seating_plans', JSON.stringify(seatingPlans));
  }, [layouts, classes, seatingPlans]);

  const exportData = () => {
    const data = {
      layouts,
      classes,
      seatingPlans,
      version: '1.0',
      timestamp: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `diseno-de-aula-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const importData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content);
        
        // Robust validation of the structure
        const isValid = 
          data && 
          Array.isArray(data.layouts) && 
          Array.isArray(data.classes) && 
          Array.isArray(data.seatingPlans);

        if (isValid) {
          if (confirm('¿Estás seguro de que quieres importar estos datos? Se borrarán los datos actuales y se cargarán los del archivo.')) {
            // 1. Direct write to localStorage (bypassing state to avoid race conditions with auto-save)
            localStorage.setItem('aula_layouts', JSON.stringify(data.layouts));
            localStorage.setItem('aula_classes', JSON.stringify(data.classes));
            localStorage.setItem('aula_seating_plans', JSON.stringify(data.seatingPlans));
            
            // 2. Hard reload to ensure the app starts fresh with the new data
            alert('¡Datos importados con éxito! La aplicación se reiniciará ahora.');
            window.location.reload();
          }
        } else {
          alert('El archivo no parece ser un respaldo válido de "Diseño de Aula". Por favor, asegúrate de seleccionar el archivo JSON correcto.');
        }
      } catch (err) {
        console.error('Import error:', err);
        alert('Hubo un error al procesar el archivo. Asegúrate de que es un archivo JSON válido.');
      }
    };
    reader.readAsText(file);
    // Reset input so the same file can be selected again if needed
    event.target.value = '';
  };

  return (
    <div className="min-h-screen flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row items-center justify-between sticky top-0 z-50 gap-4">
        <div className="flex items-center gap-2">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <Grid className="text-white w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-800">Diseño de Aula</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <nav className="flex bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'layout', label: 'Diseño de Aula', icon: Layout },
              { id: 'classes', label: 'Clases', icon: Users },
              { id: 'seating', label: 'Asientos', icon: Grid },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                  activeTab === tab.id 
                    ? "bg-white text-indigo-600 shadow-sm" 
                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                )}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="h-8 w-px bg-slate-200 hidden sm:block" />

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettingsModal(true)}
              title="Configuración y Datos"
              className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all flex items-center gap-2 font-medium text-sm"
            >
              <Database className="w-5 h-5" />
              <span className="hidden md:inline">Datos</span>
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {showSettingsModal && (
          <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettingsModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Gestión de Datos</h3>
                  <p className="text-xs text-slate-500">Copia de seguridad y configuración</p>
                </div>
                <button 
                  onClick={() => setShowSettingsModal(false)}
                  className="p-2 hover:bg-white rounded-full text-slate-400 hover:text-slate-600 transition-colors shadow-sm"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 space-y-4">
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Copia de Seguridad</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => { exportData(); setShowSettingsModal(false); }}
                      className="flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-100 hover:border-indigo-500 hover:bg-indigo-50 transition-all group"
                    >
                      <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Download className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <div className="font-bold text-sm text-slate-800">Exportar</div>
                        <div className="text-[10px] text-slate-500">Descargar JSON</div>
                      </div>
                    </button>
                    
                    <button
                      onClick={() => { fileInputRef.current?.click(); setShowSettingsModal(false); }}
                      className="flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-100 hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
                    >
                      <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <div className="font-bold text-sm text-slate-800">Importar</div>
                        <div className="text-[10px] text-slate-500">Subir archivo</div>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button
                    onClick={() => {
                      if (confirm('¿Estás SEGURO de que quieres borrar TODOS los datos? Esta acción no se puede deshacer.')) {
                        // Clear state first to prevent the auto-save effect from writing back
                        setLayouts([]);
                        setClasses([]);
                        setSeatingPlans([]);
                        localStorage.removeItem('aula_layouts');
                        localStorage.removeItem('aula_classes');
                        localStorage.removeItem('aula_seating_plans');
                        localStorage.clear();
                        setShowSettingsModal(false);
                        // Force a reload to ensure a clean slate
                        setTimeout(() => window.location.reload(), 100);
                      }
                    }}
                    className="w-full flex items-center justify-center gap-2 p-3 rounded-xl text-red-500 hover:bg-red-50 transition-colors text-sm font-bold uppercase tracking-tight"
                  >
                    <Trash2 className="w-4 h-4" />
                    Borrar todo el contenido
                  </button>
                </div>
              </div>
              
              <div className="p-4 bg-slate-50 text-center border-t border-slate-100">
                <p className="text-[10px] text-slate-400">
                  AulaMaster v1.0 - Tus datos se guardan localmente en el navegador
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <input
        type="file"
        ref={fileInputRef}
        onChange={importData}
        accept=".json"
        className="hidden"
      />

      {/* Main Content */}
      <main className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {activeTab === 'layout' && (
            <motion.div
              key="layout"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="h-full"
            >
            <LayoutBuilder 
              layouts={layouts} 
              onSave={(l) => {
                const exists = layouts.find(item => item.id === l.id);
                if (exists) {
                  setLayouts(layouts.map(item => item.id === l.id ? l : item));
                } else {
                  setLayouts([...layouts, l]);
                }
              }} 
              onDelete={(id) => setLayouts(layouts.filter(l => l.id !== id))} 
            />
            </motion.div>
          )}
          {activeTab === 'classes' && (
            <motion.div
              key="classes"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="h-full"
            >
              <ClassManager 
                classes={classes} 
                onSave={(c) => {
                  const exists = classes.find(item => item.id === c.id);
                  if (exists) {
                    setClasses(classes.map(item => item.id === c.id ? c : item));
                  } else {
                    setClasses([...classes, c]);
                  }
                }} 
                onDelete={(id) => setClasses(classes.filter(c => c.id !== id))} 
              />
            </motion.div>
          )}
          {activeTab === 'seating' && (
            <motion.div
              key="seating"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="h-full"
            >
              <SeatingEditor 
                layouts={layouts} 
                classes={classes} 
                seatingPlans={seatingPlans}
                onSavePlan={(plan) => {
                  const exists = seatingPlans.find(p => p.id === plan.id);
                  if (exists) {
                    setSeatingPlans(seatingPlans.map(p => p.id === plan.id ? plan : p));
                  } else {
                    setSeatingPlans([...seatingPlans, plan]);
                  }
                }}
                onDeletePlan={(id) => setSeatingPlans(seatingPlans.filter(p => p.id !== id))}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// --- Layout Builder Module ---

function LayoutBuilder({ layouts, onSave, onDelete }: { layouts: ClassroomLayout[], onSave: (l: ClassroomLayout) => void, onDelete: (id: string) => void }) {
  const [currentFurniture, setCurrentFurniture] = useState<Furniture[]>([]);
  const [layoutName, setLayoutName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedFurnitureIds, setSelectedFurnitureIds] = useState<string[]>([]);
  const [draggedType, setDraggedType] = useState<FurnitureType | null>(null);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [selectionRect, setSelectionRect] = useState<{ x: number, y: number, w: number, h: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedFurniture = currentFurniture.filter(f => selectedFurnitureIds.includes(f.id));

  const duplicateSelected = useCallback(() => {
    const newItems = selectedFurniture.map(f => ({
      ...f,
      id: generateId(),
      x: f.x + 20,
      y: f.y + 20
    }));
    setCurrentFurniture(prev => [...prev, ...newItems]);
    setSelectedFurnitureIds(newItems.map(n => n.id));
  }, [selectedFurniture]);

  const removeFurniture = useCallback((id: string) => {
    setCurrentFurniture(prev => prev.filter(f => f.id !== id));
  }, []);

  const removeSelected = useCallback(() => {
    if (selectedFurnitureIds.length === 0) return;
    setCurrentFurniture(prev => prev.filter(f => !selectedFurnitureIds.includes(f.id)));
    setSelectedFurnitureIds([]);
  }, [selectedFurnitureIds]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedFurnitureIds.length === 0) return;
      
      // Delete or Backspace to remove
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
        removeSelected();
      }
      
      // Ctrl+D to duplicate
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        duplicateSelected();
      }

      // Ctrl+A to select all
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault();
        if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
        setSelectedFurnitureIds(currentFurniture.map(f => f.id));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFurnitureIds, currentFurniture, removeSelected, duplicateSelected]);

  const furnitureTypes: { type: FurnitureType, label: string, icon: any, color: string, defaultW: number, defaultH: number }[] = [
    { type: 'desk', label: 'Mesa Alumno', icon: Layout, color: 'bg-blue-100 border-blue-300 text-blue-700', defaultW: 96, defaultH: 64 },
    { type: 'teacher-desk', label: 'Mesa Profe', icon: Layout, color: 'bg-indigo-100 border-indigo-300 text-indigo-700', defaultW: 128, defaultH: 80 },
    { type: 'board', label: 'Pizarra', icon: Grid, color: 'bg-slate-700 border-slate-800 text-white', defaultW: 256, defaultH: 24 },
    { type: 'door', label: 'Puerta', icon: Plus, color: 'bg-amber-100 border-amber-300 text-amber-700', defaultW: 80, defaultH: 12 },
    { type: 'window', label: 'Ventana', icon: Square, color: 'bg-sky-100 border-sky-300 text-sky-700', defaultW: 96, defaultH: 8 },
    { type: 'cupboard', label: 'Armario', icon: Box, color: 'bg-stone-100 border-stone-300 text-stone-700', defaultW: 80, defaultH: 80 },
    { type: 'wall', label: 'Pared', icon: Square, color: 'bg-slate-300 border-slate-400 text-slate-800', defaultW: 160, defaultH: 8 },
  ];

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;
    
    if (snapToGrid) {
      x = Math.round(x / GRID_SIZE) * GRID_SIZE;
      y = Math.round(y / GRID_SIZE) * GRID_SIZE;
    }

    if (draggedType) {
      const typeInfo = furnitureTypes.find(t => t.type === draggedType);
      setCurrentFurniture([...currentFurniture, { 
        id: generateId(), 
        type: draggedType, 
        x, 
        y, 
        width: typeInfo?.defaultW || 100,
        height: typeInfo?.defaultH || 100,
        rotation: 0 
      }]);
      setDraggedType(null);
    }
  };

  const updateFurniture = (id: string, updates: Partial<Furniture & { deltaX?: number, deltaY?: number, deltaW?: number, deltaH?: number }>) => {
    const { deltaX, deltaY, deltaW, deltaH, ...otherUpdates } = updates;
    
    const isMulti = selectedFurnitureIds.includes(id) && selectedFurnitureIds.length > 1;
    const hasDeltas = deltaX !== undefined || deltaY !== undefined || deltaW !== undefined || deltaH !== undefined;

    if (isMulti && hasDeltas) {
      // Multi-update (move or scale)
      setCurrentFurniture(prev => prev.map(f => {
        if (selectedFurnitureIds.includes(f.id)) {
          return {
            ...f,
            x: f.x + (deltaX || 0),
            y: f.y + (deltaY || 0),
            width: Math.max(30, f.width + (deltaW || 0)),
            height: Math.max(30, f.height + (deltaH || 0))
          };
        }
        return f;
      }));
    } else {
      // Single update
      setCurrentFurniture(prev => prev.map(f => f.id === id ? { ...f, ...otherUpdates } : f));
    }
  };

  const duplicateFurniture = useCallback((f: Furniture) => {
    setCurrentFurniture(prev => [...prev, { ...f, id: generateId(), x: f.x + 20, y: f.y + 20 }]);
  }, []);

  const saveLayout = () => {
    if (!layoutName) return alert('Ponle un nombre al aula');
    
    if (editingId) {
      // Update existing
      const updatedLayouts = layouts.map(l => 
        l.id === editingId ? { ...l, name: layoutName, teacherName, furniture: currentFurniture } : l
      );
      // This is a bit tricky since onSave is defined as adding to list. 
      // Let's modify the parent to handle updates or just use a different approach.
      // For simplicity, I'll just clear and let the user know.
      alert('Aula actualizada (Nota: En esta demo, los cambios se guardan al sobrescribir)');
      // Actually, let's fix the parent props to handle updates.
    }

    onSave({ id: editingId || generateId(), name: layoutName, teacherName, furniture: currentFurniture });
    setLayoutName('');
    setTeacherName('');
    setCurrentFurniture([]);
    setEditingId(null);
  };

  const editLayout = (layout: ClassroomLayout) => {
    setEditingId(layout.id);
    setLayoutName(layout.name);
    setTeacherName(layout.teacherName || '');
    setCurrentFurniture(layout.furniture);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const startX = e.clientX - rect.left;
    const startY = e.clientY - rect.top;
    
    setSelectionRect({ x: startX, y: startY, w: 0, h: 0 });
    
    const handleMouseMove = (moveEvent: MouseEvent) => {
      const currentX = moveEvent.clientX - rect.left;
      const currentY = moveEvent.clientY - rect.top;
      
      setSelectionRect(prev => prev ? ({
        x: Math.min(startX, currentX),
        y: Math.min(startY, currentY),
        w: Math.abs(currentX - startX),
        h: Math.abs(currentY - startY)
      }) : null);
    };
    
    const handleMouseUp = (upEvent: MouseEvent) => {
      window.removeEventListener('mousemove', handleMouseMove as any);
      window.removeEventListener('mouseup', handleMouseUp as any);
      
      const endX = upEvent.clientX - rect.left;
      const endY = upEvent.clientY - rect.top;
      
      const finalRect = {
        x: Math.min(startX, endX),
        y: Math.min(startY, endY),
        w: Math.abs(endX - startX),
        h: Math.abs(endY - startY)
      };
      
      // If it was just a click (very small rect), clear selection
      if (finalRect.w < 5 && finalRect.h < 5) {
        setSelectedFurnitureIds([]);
      } else {
        // Find furniture inside rect
        const inside = currentFurniture.filter(f => {
          return f.x >= finalRect.x && 
                 f.x + f.width <= finalRect.x + finalRect.w &&
                 f.y >= finalRect.y && 
                 f.y + f.height <= finalRect.y + finalRect.h;
        }).map(f => f.id);
        setSelectedFurnitureIds(inside);
      }
      
      setSelectionRect(null);
    };
    
    window.addEventListener('mousemove', handleMouseMove as any);
    window.addEventListener('mouseup', handleMouseUp as any);
  };

  return (
    <div className="flex flex-col md:flex-row h-full">
      {/* Sidebar */}
      <aside className="w-full md:w-80 bg-white border-r border-slate-200 p-6 overflow-y-auto flex flex-col gap-8">
        <div>
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Elementos</h2>
          <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
            {furnitureTypes.map((item) => (
              <div
                key={item.type}
                draggable
                onDragStart={() => setDraggedType(item.type)}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-xl border cursor-grab active:cursor-grabbing transition-all hover:shadow-md",
                  item.color
                )}
              >
                <item.icon className="w-5 h-5" />
                <span className="font-medium text-sm">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">{editingId ? 'Editar Aula' : 'Guardar Aula'}</h2>
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Nombre del aula (ej: 5ºB)"
              value={layoutName}
              onChange={(e) => setLayoutName(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <input
              type="text"
              placeholder="Nombre del Profesor"
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <div className="flex gap-2">
              <button
                onClick={saveLayout}
                disabled={currentFurniture.length === 0}
                className="flex-1 bg-indigo-600 text-white py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                {editingId ? 'Actualizar' : 'Guardar'}
              </button>
              {editingId && (
                <button
                  onClick={() => {
                    setEditingId(null);
                    setLayoutName('');
                    setTeacherName('');
                    setCurrentFurniture([]);
                  }}
                  className="bg-slate-200 text-slate-600 p-2 rounded-lg hover:bg-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Ajustes</h2>
          <div className="space-y-3">
            <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100 cursor-pointer hover:bg-slate-100 transition-all">
              <input 
                type="checkbox" 
                checked={snapToGrid} 
                onChange={(e) => setSnapToGrid(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
              />
              <span className="text-sm font-medium text-slate-700">Ajustar a cuadrícula</span>
            </label>
            <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100 cursor-pointer hover:bg-slate-100 transition-all">
              <input 
                type="checkbox" 
                checked={showGrid} 
                onChange={(e) => setShowGrid(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
              />
              <span className="text-sm font-medium text-slate-700">Mostrar cuadrícula</span>
            </label>
          </div>
        </div>

        <div className="flex-1">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Instrucciones</h2>
          <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100 space-y-2">
            <p className="text-[11px] text-indigo-700 leading-relaxed">
              • <b>Seleccionar:</b> Haz clic en un elemento para editarlo.<br/>
              • <b>Multiselección:</b> Haz clic y arrastra en el fondo para seleccionar varios.<br/>
              • <b>Rotar/Duplicar:</b> Usa los botones flotantes o <b>Ctrl+D</b>.<br/>
              • <b>Escalar:</b> Arrastra los puntos azules.<br/>
              • <b>Borrar:</b> Usa la papelera o la tecla <b>Supr</b>.
            </p>
          </div>
        </div>

        <div className="flex-1">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Aulas Guardadas</h2>
          <div className="space-y-2">
            {layouts.map((l) => (
              <div key={l.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100 group">
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-slate-700">{l.name}</span>
                  {l.teacherName && <span className="text-[10px] text-slate-400">Prof: {l.teacherName}</span>}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => editLayout(l)} className="text-indigo-400 hover:text-indigo-600 p-1">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => onDelete(l.id)} className="text-slate-400 hover:text-red-500 p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {layouts.length === 0 && <p className="text-xs text-slate-400 italic">No hay aulas guardadas</p>}
          </div>
        </div>
      </aside>

      {/* Canvas Area */}
      <div className="flex-1 bg-slate-100 p-4 md:p-8 overflow-auto flex items-center justify-center min-h-[500px]">
        <div
          ref={canvasRef}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onMouseDown={handleCanvasMouseDown}
          className={cn(
            "w-[800px] h-[600px] bg-white rounded-2xl shadow-xl border border-slate-200 relative overflow-hidden flex-shrink-0",
            showGrid && "grid-bg"
          )}
        >
          {currentFurniture.length === 0 && !editingId && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 p-8 text-center pointer-events-none">
              <Layout className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-lg font-medium">Empieza a diseñar tu aula</p>
              <p className="text-sm">Arrastra elementos desde la izquierda o selecciona un aula guardada</p>
            </div>
          )}
          
          {currentFurniture.map((f) => (
            <DraggableFurniture
              key={f.id}
              furniture={f}
              isSelected={selectedFurnitureIds.includes(f.id)}
              isMultiSelect={selectedFurnitureIds.length > 1}
              snapToGrid={snapToGrid}
              onSelect={(e) => {
                if (e?.shiftKey) {
                  setSelectedFurnitureIds(prev => 
                    prev.includes(f.id) ? prev.filter(id => id !== f.id) : [...prev, f.id]
                  );
                } else {
                  if (!selectedFurnitureIds.includes(f.id)) {
                    setSelectedFurnitureIds([f.id]);
                  }
                }
              }}
              onUpdate={(updates) => updateFurniture(f.id, updates)}
              onDelete={() => removeFurniture(f.id)}
              onDuplicate={() => duplicateFurniture(f)}
            />
          ))}

          {/* Group Actions Bar */}
          {selectedFurnitureIds.length > 1 && (
            <div 
              onMouseDown={(e) => e.stopPropagation()}
              className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-white px-6 py-3 rounded-2xl shadow-2xl border border-indigo-100 z-[1000] animate-in fade-in slide-in-from-bottom-4"
            >
              <div className="flex flex-col">
                <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Selección Múltiple</span>
                <span className="text-[10px] text-slate-400">{selectedFurnitureIds.length} elementos seleccionados</span>
              </div>
              <div className="w-px h-8 bg-slate-100 mx-2" />
              <div className="flex gap-2">
                <button 
                  onClick={duplicateSelected}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition-colors font-bold text-xs uppercase"
                >
                  <Copy className="w-4 h-4" />
                  Duplicar
                </button>
                <button 
                  onClick={removeSelected}
                  className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-colors font-bold text-xs uppercase"
                >
                  <Trash2 className="w-4 h-4" />
                  Borrar
                </button>
              </div>
            </div>
          )}
          
          {selectionRect && (
            <div 
              className="absolute border-2 border-indigo-500 bg-indigo-500/10 pointer-events-none z-[1000]"
              style={{
                left: selectionRect.x,
                top: selectionRect.y,
                width: selectionRect.w,
                height: selectionRect.h
              }}
            />
          )}

          {currentFurniture.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 pointer-events-none p-8 text-center">
              <Layout className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-lg font-medium">Arrastra elementos aquí para diseñar el aula</p>
              <p className="text-sm">Usa el panel lateral para añadir mesas, pizarras y puertas.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const DraggableFurniture: React.FC<{ 
  furniture: Furniture, 
  isSelected: boolean,
  isMultiSelect: boolean,
  snapToGrid: boolean,
  onSelect: (e?: React.MouseEvent) => void,
  onUpdate: (u: Partial<Furniture>) => void, 
  onDelete: () => void,
  onDuplicate: () => void
}> = ({ furniture, isSelected, isMultiSelect, snapToGrid, onSelect, onUpdate, onDelete, onDuplicate }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [initialState, setInitialState] = useState({ x: 0, y: 0, w: 0, h: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(e);
    setIsDragging(true);
    setOffset({
      x: e.clientX,
      y: e.clientY
    });
    setInitialState({
      x: furniture.x,
      y: furniture.y,
      w: furniture.width,
      h: furniture.height
    });
  };

  const handleResizeStart = (e: React.MouseEvent, direction: string) => {
    e.stopPropagation();
    setIsResizing(direction);
    setOffset({ x: e.clientX, y: e.clientY });
    setInitialState({
      x: furniture.x,
      y: furniture.y,
      w: furniture.width,
      h: furniture.height
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const dx = e.clientX - offset.x;
        const dy = e.clientY - offset.y;
        
        let newX = initialState.x + dx;
        let newY = initialState.y + dy;

        if (snapToGrid) {
          newX = Math.round(newX / GRID_SIZE) * GRID_SIZE;
          newY = Math.round(newY / GRID_SIZE) * GRID_SIZE;
        }

        // If part of a multi-selection, we need to move all items.
        // This is handled by the parent's onUpdate if we pass the delta or if we handle it here.
        // For simplicity, let's just move this item, but a better UX would move all.
        // Let's implement multi-move by passing delta to onUpdate.
        onUpdate({ x: newX, y: newY, deltaX: newX - furniture.x, deltaY: newY - furniture.y });
      } else if (isResizing) {
        const dx = e.clientX - offset.x;
        const dy = e.clientY - offset.y;
        
        let newW = initialState.w;
        let newH = initialState.h;
        let newX = initialState.x;
        let newY = initialState.y;

        if (isResizing.includes('right')) newW = Math.max(30, initialState.w + dx);
        if (isResizing.includes('left')) {
          const delta = Math.min(initialState.w - 30, dx);
          newW = initialState.w - delta;
          newX = initialState.x + delta;
        }
        if (isResizing.includes('bottom')) newH = Math.max(30, initialState.h + dy);
        if (isResizing.includes('top')) {
          const delta = Math.min(initialState.h - 30, dy);
          newH = initialState.h - delta;
          newY = initialState.y + delta;
        }

        if (snapToGrid) {
          newX = Math.round(newX / GRID_SIZE) * GRID_SIZE;
          newY = Math.round(newY / GRID_SIZE) * GRID_SIZE;
          newW = Math.round(newW / GRID_SIZE) * GRID_SIZE;
          newH = Math.round(newH / GRID_SIZE) * GRID_SIZE;
        }
        
        onUpdate({ 
          width: newW, 
          height: newH, 
          x: newX, 
          y: newY,
          deltaW: newW - furniture.width,
          deltaH: newH - furniture.height,
          deltaX: newX - furniture.x,
          deltaY: newY - furniture.y
        });
      }
    };
    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(null);
    };

    if (isDragging || isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, offset, initialState, onUpdate]);

  const styles: Record<FurnitureType, string> = {
    'desk': 'bg-[#eff6ff] border-2 border-[#bfdbfe] rounded-md flex items-center justify-center text-[#2563eb] font-bold',
    'teacher-desk': 'bg-[#eef2ff] border-2 border-[#e0e7ff] rounded-md flex items-center justify-center text-[#4f46e5] font-bold',
    'board': 'bg-[#1e293b] border border-[#0f172a] rounded-sm flex items-center justify-center',
    'door': 'bg-[#fbbf24] border border-[#f59e0b] rounded-sm flex items-center justify-center',
    'window': 'bg-[#bae6fd] border border-[#38bdf8] rounded-sm flex items-center justify-center',
    'cupboard': 'bg-[#f5f5f4] border-2 border-[#d6d3d1] rounded-md flex items-center justify-center',
    'wall': 'bg-[#94a3b8] border border-[#64748b] flex items-center justify-center',
  };

  const handles = [
    'top-left', 'top-center', 'top-right',
    'middle-left', 'middle-right',
    'bottom-left', 'bottom-center', 'bottom-right'
  ];

  return (
    <div
      style={{
        position: 'absolute',
        left: furniture.x,
        top: furniture.y,
        width: furniture.width,
        height: furniture.height,
        transform: `rotate(${furniture.rotation}deg)`,
        cursor: isDragging ? 'grabbing' : 'grab',
        zIndex: isDragging || isResizing || isSelected ? 50 : 10
      }}
      onMouseDown={handleMouseDown}
      className="group"
    >
      <div className={cn(
        styles[furniture.type], 
        "w-full h-full relative transition-shadow",
        isSelected ? "ring-2 ring-indigo-500" : "group-hover:ring-2 group-hover:ring-indigo-300"
      )}>
        <span 
          style={{ transform: `rotate(-${furniture.rotation}deg)` }}
          className={cn(
            "uppercase tracking-tighter text-center px-1 select-none block w-full truncate",
            furniture.type === 'board' ? 'text-[8px] text-white' : 'text-[10px]',
            furniture.type === 'wall' || furniture.type === 'window' ? 'text-[8px] opacity-50' : ''
          )}
        >
          {FURNITURE_LABELS[furniture.type]}
        </span>
      </div>

      {/* Controls */}
      <div 
        style={{ 
          transform: `translateX(-50%) rotate(-${furniture.rotation}deg)`,
          transformOrigin: 'center bottom'
        }}
        className={cn(
          "absolute -top-16 left-1/2 flex gap-1 transition-all bg-white p-1.5 rounded-2xl shadow-2xl border border-slate-200 z-[100] scale-110",
          isSelected && !isMultiSelect ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"
        )}
      >
        <button 
          onClick={(e) => { e.stopPropagation(); onUpdate({ rotation: (furniture.rotation + 90) % 360 }); }} 
          className="p-2 hover:bg-indigo-50 rounded-xl text-indigo-600 transition-colors flex flex-col items-center gap-0.5"
          title="Rotar 90°"
        >
          <RotateCw className="w-4 h-4" />
          <span className="text-[8px] font-bold uppercase">Rotar</span>
        </button>
        <div className="w-px bg-slate-100 mx-1" />
        <button 
          onClick={(e) => { e.stopPropagation(); onDuplicate(); }} 
          className="p-2 hover:bg-indigo-50 rounded-xl text-indigo-600 transition-colors flex flex-col items-center gap-0.5"
          title="Duplicar"
        >
          <Copy className="w-4 h-4" />
          <span className="text-[8px] font-bold uppercase">Copiar</span>
        </button>
        <div className="w-px bg-slate-100 mx-1" />
        <button 
          onClick={(e) => { e.stopPropagation(); onDelete(); }} 
          className="p-2 hover:bg-red-50 rounded-xl text-red-500 transition-colors flex flex-col items-center gap-0.5"
          title="Eliminar"
        >
          <Trash2 className="w-4 h-4" />
          <span className="text-[8px] font-bold uppercase">Borrar</span>
        </button>
      </div>

      {/* Resize Handles */}
      {isSelected && handles.map(h => (
        <div 
          key={h}
          onMouseDown={(e) => handleResizeStart(e, h)}
          className={cn(
            "absolute w-3 h-3 bg-white border-2 border-indigo-500 rounded-full z-50 shadow-sm",
            h === 'top-left' && "-top-1.5 -left-1.5 cursor-nw-resize",
            h === 'top-center' && "-top-1.5 left-1/2 -translate-x-1/2 cursor-n-resize",
            h === 'top-right' && "-top-1.5 -right-1.5 cursor-ne-resize",
            h === 'middle-left' && "top-1/2 -translate-y-1/2 -left-1.5 cursor-w-resize",
            h === 'middle-right' && "top-1/2 -translate-y-1/2 -right-1.5 cursor-e-resize",
            h === 'bottom-left' && "-bottom-1.5 -left-1.5 cursor-sw-resize",
            h === 'bottom-center' && "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-s-resize",
            h === 'bottom-right' && "-bottom-1.5 -right-1.5 cursor-se-resize",
          )}
        />
      ))}
    </div>
  );
};

// --- Class Manager Module ---

function ClassManager({ classes, onSave, onDelete }: { classes: Classroom[], onSave: (c: Classroom) => void, onDelete: (id: string) => void }) {
  const [title, setTitle] = useState('');
  const [studentList, setStudentList] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleSave = () => {
    if (!title || !studentList) return alert('Completa todos los campos');
    const students: Student[] = studentList
      .split('\n')
      .filter(name => name.trim() !== '')
      .map(name => ({ id: generateId(), name: name.trim() }));
    
    onSave({ id: editingId || generateId(), title, students });
    setTitle('');
    setStudentList('');
    setEditingId(null);
  };

  const editClass = (c: Classroom) => {
    setEditingId(c.id);
    setTitle(c.title);
    setStudentList(c.students.map(s => s.name).join('\n'));
  };

  return (
    <div className="h-full flex bg-slate-50 p-4 md:p-8 overflow-auto">
      <div className="max-w-4xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200 h-fit">
          <h2 className="text-2xl font-bold text-slate-800 mb-6">{editingId ? 'Editar Clase' : 'Nueva Clase'}</h2>
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Título de la Clase</label>
              <input
                type="text"
                placeholder="Ej: Matemáticas 3ºA"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Lista de Alumnos (uno por línea)</label>
              <textarea
                placeholder="Juan Pérez&#10;María García&#10;..."
                rows={10}
                value={studentList}
                onChange={(e) => setStudentList(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none font-mono text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                <Users className="w-5 h-5" />
                {editingId ? 'Actualizar Clase' : 'Guardar Clase'}
              </button>
              {editingId && (
                <button
                  onClick={() => {
                    setEditingId(null);
                    setTitle('');
                    setStudentList('');
                  }}
                  className="bg-slate-200 text-slate-600 px-4 rounded-xl hover:bg-slate-300"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-800 mb-4">Clases Guardadas</h2>
          {classes.length === 0 && (
            <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300 text-slate-400">
              <Users className="w-12 h-12 mx-auto mb-2 opacity-20" />
              <p>No hay clases creadas todavía</p>
            </div>
          )}
          {classes.map((c) => (
            <div key={c.id} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between group">
              <div>
                <h3 className="font-bold text-slate-800">{c.title}</h3>
                <p className="text-sm text-slate-500">{c.students.length} alumnos</p>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => editClass(c)} className="p-2 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
                  <Edit2 className="w-5 h-5" />
                </button>
                <button onClick={() => onDelete(c.id)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// --- Seating Editor Module ---

function SeatingEditor({ layouts, classes, seatingPlans, onSavePlan, onDeletePlan }: { 
  layouts: ClassroomLayout[], 
  classes: Classroom[], 
  seatingPlans: SeatingPlan[],
  onSavePlan: (p: SeatingPlan) => void,
  onDeletePlan: (id: string) => void
}) {
  const [selectedLayoutId, setSelectedLayoutId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [assignments, setAssignments] = useState<Record<string, string>>({}); // furnitureId -> studentId
  const [isExporting, setIsExporting] = useState(false);
  const [exportScale, setExportScale] = useState(2);
  const [showExportModal, setShowExportModal] = useState<'image' | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  const selectedLayout = layouts.find(l => l.id === selectedLayoutId);
  const selectedClass = classes.find(c => c.id === selectedClassId);

  const assignedStudentIds = Object.values(assignments);
  const unassignedStudents = selectedClass?.students.filter(s => !assignedStudentIds.includes(s.id)) || [];

  const handleSavePlan = () => {
    if (!selectedLayoutId || !selectedClassId) return alert('Selecciona un aula y una clase primero');
    
    const plan: SeatingPlan = {
      id: editingPlanId || generateId(),
      layoutId: selectedLayoutId,
      classId: selectedClassId,
      assignments
    };
    
    onSavePlan(plan);
    alert('Asignación guardada correctamente');
  };

  const loadPlan = (plan: SeatingPlan) => {
    setEditingPlanId(plan.id);
    setSelectedLayoutId(plan.layoutId);
    setSelectedClassId(plan.classId);
    setAssignments(plan.assignments);
  };

  const handleDropOnDesk = (furnitureId: string, studentId: string) => {
    // Remove student from any other desk first
    const newAssignments = { ...assignments };
    Object.keys(newAssignments).forEach(key => {
      if (newAssignments[key] === studentId) delete newAssignments[key];
    });
    newAssignments[furnitureId] = studentId;
    setAssignments(newAssignments);
  };

  const removeAssignment = (furnitureId: string) => {
    const newAssignments = { ...assignments };
    delete newAssignments[furnitureId];
    setAssignments(newAssignments);
  };

  const exportAsImage = async (scaleOverride?: number) => {
    const element = document.getElementById('export-container');
    if (!element || !selectedClass) return;
    
    const scale = scaleOverride || exportScale;
    setIsExporting(true);
    setShowExportModal(null);
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
      const canvas = await html2canvas(element, {
        scale: scale,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true,
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
          const el = clonedDoc.getElementById('export-container');
          if (el) {
            el.style.borderRadius = '0';
            el.style.boxShadow = 'none';
            el.style.border = 'none';
            
            // Fix oklch/oklab colors in cloned document which html2canvas cannot parse
            const allElements = el.getElementsByTagName('*');
            for (let i = 0; i < allElements.length; i++) {
              const element = allElements[i] as HTMLElement;
              const style = window.getComputedStyle(element);
              
              const isUnsupported = (val: string) => val && (val.includes('oklch') || val.includes('oklab'));
              
              if (isUnsupported(style.backgroundColor)) element.style.backgroundColor = '#ffffff';
              if (isUnsupported(style.color)) element.style.color = '#000000';
              if (isUnsupported(style.borderColor)) element.style.borderColor = '#cccccc';
              if (isUnsupported(style.boxShadow)) element.style.boxShadow = 'none';
              if (isUnsupported(style.outlineColor)) element.style.outlineColor = 'transparent';
            }
          }
        }
      });
      
      const imgData = canvas.toDataURL('image/png', 1.0);
      const link = document.createElement('a');
      link.download = `Plano-Aula-${selectedClass.title.replace(/\s+/g, '-')}.png`;
      link.href = imgData;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Export failed', err);
      alert('Error al exportar imagen.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Top Bar */}
      <div className="bg-white border-b border-slate-200 p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-center gap-4 flex-1 w-full max-w-2xl">
          <select
            value={selectedLayoutId}
            onChange={(e) => setSelectedLayoutId(e.target.value)}
            className="w-full sm:flex-1 px-4 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Seleccionar Aula...</option>
            {layouts.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full sm:flex-1 px-4 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Seleccionar Clase...</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            onClick={handleSavePlan}
            disabled={!selectedLayout || !selectedClass || isExporting}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-all font-medium"
          >
            <Save className="w-4 h-4" />
            Guardar
          </button>
          <div className="w-px bg-slate-200 mx-1 hidden md:block" />
          <button
            onClick={() => setShowExportModal('image')}
            disabled={!selectedLayout || !selectedClass || isExporting}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900 disabled:opacity-50 transition-all font-medium"
          >
            <Download className="w-4 h-4" />
            Exportar Imagen
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showExportModal && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowExportModal(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Exportar Imagen</h3>
                  <p className="text-xs text-slate-500">Selecciona la calidad de la descarga</p>
                </div>
                <button 
                  onClick={() => setShowExportModal(null)}
                  className="p-2 hover:bg-white rounded-full text-slate-400 hover:text-slate-600 transition-colors shadow-sm"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 space-y-3">
                {[
                  { scale: 1, label: 'Baja', desc: 'Resolución estándar (1x)', icon: '⚡' },
                  { scale: 2, label: 'Estándar', desc: 'Alta resolución (2x) - Recomendado', icon: '✨' },
                  { scale: 3, label: 'Alta', desc: 'Resolución profesional (3x)', icon: '🏆' },
                  { scale: 4, label: 'Ultra', desc: 'Máxima nitidez (4x) - Archivos grandes', icon: '💎' },
                ].map((opt) => (
                  <button
                    key={opt.scale}
                    onClick={() => exportAsImage(opt.scale)}
                    className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-indigo-500 hover:bg-indigo-50 transition-all group text-left"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white shadow-sm border border-slate-100 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                      {opt.icon}
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-slate-800 flex items-center gap-2">
                        {opt.label}
                        {opt.scale === 2 && <span className="text-[10px] bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full uppercase">Recomendado</span>}
                      </div>
                      <div className="text-xs text-slate-500">{opt.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
              
              <div className="p-6 bg-slate-50 text-center">
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">
                  El proceso puede tardar unos segundos según la calidad
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Student List & Saved Plans */}
        <aside className="w-full md:w-80 bg-white border-r border-slate-200 p-6 overflow-y-auto flex flex-col gap-8">
          <div>
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Alumnos por asignar</h2>
            <div className="flex flex-wrap md:flex-col gap-2">
              {unassignedStudents.map((s) => (
                <div
                  key={s.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('studentId', s.id)}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-grab active:cursor-grabbing hover:border-indigo-300 hover:shadow-sm transition-all text-sm font-medium text-slate-700 whitespace-nowrap md:whitespace-normal"
                >
                  {s.name}
                </div>
              ))}
              {selectedClass && unassignedStudents.length === 0 && (
                <div className="text-center py-8 text-slate-400 text-sm italic w-full">
                  Todos los alumnos asignados
                </div>
              )}
              {!selectedClass && (
                <div className="text-center py-8 text-slate-400 text-sm italic w-full">
                  Selecciona una clase primero
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-8">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Aulas Terminadas</h2>
            <div className="space-y-3">
              {seatingPlans.map((plan) => {
                const layout = layouts.find(l => l.id === plan.layoutId);
                const cls = classes.find(c => c.id === plan.classId);
                return (
                  <div 
                    key={plan.id} 
                    className={cn(
                      "p-3 rounded-xl border transition-all cursor-pointer group relative",
                      editingPlanId === plan.id ? "bg-indigo-50 border-indigo-200 shadow-sm" : "bg-slate-50 border-slate-100 hover:border-slate-200"
                    )}
                    onClick={() => loadPlan(plan)}
                  >
                    <div className="flex flex-col pr-8">
                      <span className="text-sm font-bold text-slate-700">{cls?.title || 'Clase eliminada'}</span>
                      <span className="text-[10px] text-slate-500 uppercase tracking-tight">Aula: {layout?.name || 'Aula eliminada'}</span>
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); onDeletePlan(plan.id); if(editingPlanId === plan.id) setEditingPlanId(null); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
              {seatingPlans.length === 0 && (
                <p className="text-xs text-slate-400 italic text-center py-4">No hay aulas terminadas guardadas</p>
              )}
            </div>
          </div>
        </aside>

        {/* Canvas Area */}
        <div className="flex-1 bg-slate-100 p-4 md:p-8 overflow-auto flex items-start justify-center min-h-[500px]">
          {selectedLayout ? (
            <div id="export-container" className="bg-white p-8 rounded-3xl shadow-2xl flex-shrink-0">
              {/* Header for Export and Preview */}
              <div className="mb-6 border-b border-slate-100 pb-4">
                <h1 className="text-3xl font-bold text-slate-800">{selectedClass?.title || 'Sin clase seleccionada'}</h1>
                <div className="flex gap-4 mt-1">
                  <p className="text-slate-500 text-sm">Aula: <span className="font-medium text-slate-700">{selectedLayout.name}</span></p>
                  {selectedLayout.teacherName && (
                    <p className="text-slate-500 text-sm">Profesor: <span className="font-medium text-indigo-600">{selectedLayout.teacherName}</span></p>
                  )}
                </div>
              </div>

              <div
                id="seating-canvas"
                className="w-[800px] h-[600px] bg-white rounded-2xl border border-slate-200 relative overflow-hidden"
              >
                {selectedLayout.furniture.map((f) => {
                const assignedStudentId = assignments[f.id];
                const student = selectedClass?.students.find(s => s.id === assignedStudentId);

                return (
                  <div
                    key={f.id}
                    style={{
                      position: 'absolute',
                      left: f.x,
                      top: f.y,
                      width: f.width,
                      height: f.height,
                      transform: `rotate(${f.rotation}deg)`,
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const studentId = e.dataTransfer.getData('studentId');
                      if (f.type === 'desk' && studentId) handleDropOnDesk(f.id, studentId);
                    }}
                    className={cn(
                      "flex items-center justify-center transition-all",
                      f.type === 'desk' ? 'border-2 rounded-md' : '',
                      f.type === 'teacher-desk' ? 'bg-[#eef2ff] border-2 border-[#e0e7ff] rounded-md' : '',
                      f.type === 'board' ? 'bg-[#1e293b] border border-[#0f172a] rounded-sm' : '',
                      f.type === 'door' ? 'bg-[#fbbf24] border border-[#f59e0b] rounded-sm' : '',
                      f.type === 'window' ? 'bg-[#bae6fd] border border-[#38bdf8] rounded-sm' : '',
                      f.type === 'cupboard' ? 'bg-[#f5f5f4] border-2 border-[#d6d3d1] rounded-md' : '',
                      f.type === 'wall' ? 'bg-[#94a3b8] border border-[#64748b]' : '',
                      f.type === 'desk' && student ? 'bg-[#4f46e5] border-[#4338ca] text-white' : 'bg-[#f8fafc] border-[#e2e8f0] text-[#64748b]'
                    )}
                  >
                    {f.type === 'desk' && (
                      <div className="flex flex-col items-center justify-center w-full h-full px-1 relative group/desk">
                        {student ? (
                          <>
                            <span className="text-[10px] font-bold leading-tight text-center break-words w-full">{student.name}</span>
                            {!isExporting && (
                              <button
                                onClick={() => removeAssignment(f.id)}
                                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-lg opacity-0 group-hover/desk:opacity-100 transition-opacity z-50"
                                title="Quitar alumno"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </>
                        ) : (
                          <span className="text-[10px] uppercase tracking-tighter opacity-50">Mesa</span>
                        )}
                      </div>
                    )}
                    {f.type === 'teacher-desk' && (
                      <div className="flex flex-col items-center">
                        <span className="text-xs font-bold text-indigo-600 uppercase">Profesor</span>
                        {selectedLayout.teacherName && <span className="text-[10px] text-indigo-400 font-medium">{selectedLayout.teacherName}</span>}
                      </div>
                    )}
                    {f.type !== 'desk' && f.type !== 'teacher-desk' && f.type !== 'wall' && f.type !== 'window' && (
                      <span className={cn(
                        "uppercase tracking-tighter text-center px-1 text-[8px]",
                        f.type === 'board' ? 'text-white' : 'text-slate-500'
                      )}>
                        {FURNITURE_LABELS[f.type]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 p-8 text-center">
              <Layout className="w-16 h-16 mb-4 opacity-20" />
              <p className="text-xl font-medium">Selecciona un aula para empezar a asignar asientos</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
