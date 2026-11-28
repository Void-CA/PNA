import React from 'react';
import {
    LayoutDashboard,
    Users,
    FileSpreadsheet,
    Menu,
    MessageCircleQuestionMark,
    GraduationCap,
    UploadCloud
} from 'lucide-react';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';
import { Sheet, SheetContent, SheetTrigger } from '../ui/sheet';

interface DashboardLayoutProps {
    children: React.ReactNode;
    activeView: string;
    onViewChange: (view: string) => void;
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const NAV_ITEMS = [
    { id: 'overview', label: 'Resumen Clase', icon: LayoutDashboard },
    { id: 'students', label: 'Estudiantes', icon: Users },
    { id: 'evaluations', label: 'Evaluaciones', icon: FileSpreadsheet },
    { id: 'help', label: 'Ayuda', icon: MessageCircleQuestionMark }
];

export function DashboardLayout({
    children,
    activeView,
    onViewChange,
    onFileChange
}: DashboardLayoutProps) {

    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <div className="min-h-screen bg-slate-50/50 flex flex-col w-full">
            {/* Top Navigation */}
            <header className="fixed top-0 inset-x-0 z-30 h-16 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 border-b border-slate-800 shadow-lg shadow-slate-900/10">
                <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center gap-6">
                    <div className="flex items-center gap-3">
                        <div className="bg-indigo-600 text-white p-2 rounded-xl shadow-lg shadow-indigo-900/40">
                            <GraduationCap size={22} />
                        </div>
                    </div>

                    {/* Desktop Nav */}
                    <nav className="hidden lg:flex items-center gap-1 ml-6">
                        {NAV_ITEMS.map((item) => (
                            <Button
                                key={item.id}
                                variant="ghost"
                                onClick={() => onViewChange(item.id)}
                                className={cn(
                                    "h-10 px-4 rounded-full gap-2 font-medium transition-all",
                                    activeView === item.id
                                        ? "bg-indigo-500/20 text-white ring-1 ring-inset ring-indigo-400/40 hover:bg-indigo-500/25"
                                        : "text-slate-400 hover:bg-white/5 hover:text-white"
                                )}
                            >
                                <item.icon size={18} />
                                {item.label}
                            </Button>
                        ))}
                    </nav>

                    <div className="hidden lg:flex items-center ml-auto">
                        <Button
                            onClick={handleUploadClick}
                            className="h-10 px-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-900/40 transition-all font-medium gap-2"
                        >
                            <UploadCloud size={18} />
                            Cargar Nuevo CSV
                        </Button>
                    </div>

                    {/* Mobile Menu */}
                    <div className="lg:hidden ml-auto">
                        <Sheet>
                            <SheetTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-slate-300 hover:bg-white/5 hover:text-white"
                                >
                                    <Menu size={24} />
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="top" className="p-0">
                                <div className="flex items-center gap-3 px-5 pt-6 pb-4 border-b border-slate-100">
                                    <div className="bg-indigo-600 text-white p-2 rounded-xl shadow-sm">
                                        <GraduationCap size={20} />
                                    </div>
                                </div>
                                <div className="space-y-1 px-3 py-4">
                                    {NAV_ITEMS.map((item) => (
                                        <Button
                                            key={item.id}
                                            variant="ghost"
                                            onClick={() => onViewChange(item.id)}
                                            className={cn(
                                                "w-full justify-start gap-4 text-base h-12 font-medium rounded-xl",
                                                activeView === item.id
                                                    ? "bg-indigo-50 text-indigo-700 hover:bg-indigo-50"
                                                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                            )}
                                        >
                                            <item.icon size={20} />
                                            {item.label}
                                        </Button>
                                    ))}
                                </div>
                                <div className="px-5 pb-6">
                                    <Button
                                        onClick={handleUploadClick}
                                        className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-lg shadow-indigo-200 transition-all font-medium gap-2"
                                    >
                                        <UploadCloud size={18} />
                                        Cargar Nuevo CSV
                                    </Button>
                                </div>
                            </SheetContent>
                        </Sheet>
                    </div>
                </div>
            </header>

            <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={onFileChange}
            />

            {/* Main Content */}
            <main className="flex-1 pt-16">
                <div className="max-w-7xl mx-auto p-6 md:p-8 animate-in fade-in duration-500">
                    {children}
                </div>
            </main>
        </div>
    );
}
