import { FC } from 'react';
import { useOnboarding } from '../contexts/OnboardingContext';
import { useAuth } from '../contexts/AuthContext';

export const WelcomeModal: FC = () => {
  const { state, startOnboarding, dismissWelcome } = useOnboarding();
  const { user } = useAuth();

  if (!state.showWelcome || state.isActive) {
    return null;
  }

  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';

  const handleStartAdmin = () => {
    startOnboarding('admin');
  };

  const handleStartStaff = () => {
    startOnboarding('staff');
  };

  const handleSkip = () => {
    dismissWelcome();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden">
        {/* Header with Australian gradient */}
        <div className="border-b border-gray-200 p-6 text-gray-900">
          <h1 className="text-xl font-semibold mb-1">G'day, {user?.first_name}</h1>
          <p className="text-sm text-gray-500">
            Welcome to FlowTracker, a prototype for tracking repairs and suggestions.
          </p>
        </div>

        <div className="p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-3">
              Would you like a quick tour?
            </h2>
            <p className="text-gray-600">
              We'll show you around and help you get started. It only takes 5-10 minutes, 
              and you can skip ahead anytime.
            </p>
          </div>

          {/* Role-specific onboarding options */}
          <div className="space-y-3">
            {isAdmin && (
              <button
                onClick={handleStartAdmin}
                className="w-full bg-gray-900 text-white px-4 py-3 rounded-md font-medium hover:bg-gray-700 transition-colors flex items-center justify-between"
              >
                <span>Start Setup Guide (Admin)</span>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}

            {isStaff && !isAdmin && (
              <button
                onClick={handleStartStaff}
                className="w-full bg-gray-900 text-white px-4 py-3 rounded-md font-medium hover:bg-gray-700 transition-colors flex items-center justify-between"
              >
                <span>Quick Start Guide (Staff)</span>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}

            <button
              onClick={handleSkip}
              className="w-full bg-gray-100 text-gray-700 px-6 py-3 rounded-lg font-medium hover:bg-gray-200 transition-all"
            >
              I'll figure it out myself
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};

