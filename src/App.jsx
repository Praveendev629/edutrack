import React, { useEffect, useState } from 'react';
import { Bell, X, AlertTriangle } from 'lucide-react';
import { api } from './api';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import WelcomeBanner from './components/WelcomeBanner';
import ClassGrid from './components/ClassGrid';
import SelectedClassView from './components/SelectedClassView';
import AttendanceTracker from './components/AttendanceTracker';
import MarksPerformance from './components/MarksPerformance';
import ClassesManager from './components/ClassesManager';
import StudentsManager from './components/StudentsManager';
import AIRecommendationsView from './components/AIRecommendationsView';
import ReportsView from './components/ReportsView';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('edutrack-dark');
    return saved === null ? true : saved === 'true';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const [teacher, setTeacher] = useState(null);
  const [classes, setClasses] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);

  const [activeNav, setActiveNav] = useState('dashboard'); // dashboard | classes | students | analytics | ai | reports
  const [subView, setSubView] = useState('main'); // main | selectedClass | attendance | performance
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [transitioning, setTransitioning] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const navigateWithFade = (callback) => {
    setTransitioning(true);
    setTimeout(() => {
      callback();
      setTransitioning(false);
    }, 180);
  };

  const loadDashboard = async () => {
    try {
      const data = await api.getDashboard();
      setTeacher(data.teacher);
      setClasses(data.classes || []);
      setNotifications(data.notifications || []);
      if (!selectedClass && data.classes?.length > 0) {
        setSelectedClass(data.classes[0]);
      }
    } catch (err) {
      console.error('Dashboard load error:', err);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('edutrack-dark', String(darkMode));
  }, [darkMode]);

  const handleSelectNav = (navId) => {
    navigateWithFade(() => {
      setActiveNav(navId);
      setSelectedStudentId('');
      if (navId === 'dashboard') {
        setSubView('main');
      } else if (navId === 'analytics') {
        if (!selectedClass && classes.length > 0) setSelectedClass(classes[0]);
        setSubView('performance');
      }
    });
  };

  const handleSelectClass = (cls) => {
    navigateWithFade(() => {
      setSelectedClass(cls);
      setSelectedStudentId('');
      setActiveNav('dashboard');
      setSubView('selectedClass');
    });
  };

  const handleSelectStudentFromClass = (student) => {
    navigateWithFade(() => {
      setSelectedStudentId(String(student.id));
      setSubView('performance');
    });
  };

  const handleSelectStudentFromSearch = (student) => {
    navigateWithFade(() => {
      const cls = classes.find((c) => c.id === student.class_id);
      if (cls) setSelectedClass(cls);
      setSelectedStudentId(String(student.id));
      setActiveNav('dashboard');
      setSubView('performance');
    });
  };

  // Build breadcrumbs when inside a sub-view
  let breadcrumbs = null;
  if (activeNav === 'dashboard' && subView === 'selectedClass' && selectedClass) {
    breadcrumbs = [
      { label: 'Dashboard', onClick: () => navigateWithFade(() => setSubView('main')) },
      { label: selectedClass.name },
    ];
  } else if (activeNav === 'dashboard' && subView === 'attendance') {
    breadcrumbs = [
      { label: 'Dashboard', onClick: () => navigateWithFade(() => setSubView('main')) },
      { label: 'Attendance' },
    ];
  } else if (
    (activeNav === 'dashboard' && subView === 'performance') ||
    activeNav === 'analytics'
  ) {
    breadcrumbs = [
      { label: 'Dashboard', onClick: () => navigateWithFade(() => { setActiveNav('dashboard'); setSubView('main'); }) },
      { label: 'Performance Analytics' },
    ];
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-main)] text-[var(--text-main)]">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        teacher={teacher}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        canInstall={Boolean(installPrompt)}
        onInstallApp={handleInstallApp}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          breadcrumbs={breadcrumbs}
          onNavigateBreadcrumb={() => {
            setActiveNav('dashboard');
            setSubView('main');
          }}
          notifications={notifications}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onSelectClassFromSearch={handleSelectClass}
          onSelectStudentFromSearch={handleSelectStudentFromSearch}
          onOpenNotifications={() => setShowNotifs(true)}
          showSearch={activeNav === 'dashboard' && subView === 'main'}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <div
            key={`${activeNav}-${subView}-${selectedClass?.id || 'none'}`}
            className={`page-enter transition-all duration-200 ease-out ${
              transitioning ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
            }`}
          >
            {activeNav === 'dashboard' && subView === 'main' && (
              <>
                <WelcomeBanner teacher={teacher} />
                <ClassGrid
                  classes={classes}
                  onSelectClass={handleSelectClass}
                  onManageClasses={() => setActiveNav('classes')}
                />
              </>
            )}

            {activeNav === 'dashboard' && subView === 'selectedClass' && selectedClass && (
              <SelectedClassView
                selectedClass={selectedClass}
                onOpenAttendance={() => navigateWithFade(() => setSubView('attendance'))}
                onOpenPerformance={() => navigateWithFade(() => setSubView('performance'))}
                onSelectStudent={handleSelectStudentFromClass}
              />
            )}

            {activeNav === 'dashboard' && subView === 'attendance' && selectedClass && (
              <AttendanceTracker
                selectedClass={selectedClass}
                initialStudentId={selectedStudentId}
              />
            )}

            {((activeNav === 'dashboard' && subView === 'performance') ||
              activeNav === 'analytics') &&
              selectedClass && (
                <MarksPerformance
                  selectedClass={selectedClass}
                  initialStudentId={selectedStudentId}
                  onNavigateAi={() => setActiveNav('ai')}
                />
              )}

            {activeNav === 'classes' && (
              <ClassesManager
                onSelectClass={handleSelectClass}
                onClassesChanged={loadDashboard}
              />
            )}

            {activeNav === 'students' && (
              <StudentsManager
                classes={classes}
                initialClassId={selectedClass?.id ? String(selectedClass.id) : ''}
                onClassesChanged={loadDashboard}
              />
            )}

            {activeNav === 'ai' && (
              <AIRecommendationsView
                classes={classes}
                initialClassId={selectedClass?.id ? String(selectedClass.id) : ''}
              />
            )}

            {activeNav === 'reports' && (
              <ReportsView
                classes={classes}
                initialClassId={selectedClass?.id ? String(selectedClass.id) : ''}
              />
            )}
          </div>
        </main>
      </div>

      {/* Notifications Modal */}
      {showNotifs && (
        <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 p-4">
          <div className="card-surface mt-12 w-full max-w-md rounded-2xl p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <Bell className="h-4 w-4 text-[#D9A52B]" />
                Notifications ({notifications.length})
              </h3>
              <button
                onClick={() => setShowNotifs(false)}
                className="rounded-lg p-1 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    const cls = classes.find((c) => c.id === n.classId);
                    if (cls) handleSelectClass(cls);
                    setShowNotifs(false);
                  }}
                  className="flex w-full items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3 text-left hover:border-[#D9A52B]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <div>
                    <p className="text-sm font-semibold">{n.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">{n.time} • Click to inspect</p>
                  </div>
                </button>
              ))}
              {notifications.length === 0 && (
                <p className="text-sm text-[var(--text-muted)]">All classes are on track!</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
