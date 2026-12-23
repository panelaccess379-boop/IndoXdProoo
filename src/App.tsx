/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import {
  AppView,
  ConnectionStatus,
  CountryNode,
  FormErrors,
  RedeemResult,
  SessionRecord,
  SimulationOutcome,
  ToastItem,
  ToastType,
} from './types/vpn';
import { DEMO_COUNTRIES } from './data/countries';
import {
  isValidIpAddress,
  isValidIpCode,
  validateDemoRedeemCode,
} from './data/redeemCodes';
import { Header } from './components/Header';
import { ConnectionStage } from './components/ConnectionStage';
import { ConfigForm } from './components/ConfigForm';
import { ConnectionInfoCard } from './components/ConnectionInfoCard';
import { LocationsView } from './components/LocationsView';
import { ActivityView } from './components/ActivityView';
import { ToastContainer } from './components/ToastContainer';

const INITIAL_REDEEM: RedeemResult = {
  status: 'none',
  code: '',
  tierLabel: 'Not Applied',
  message: '',
};

const BACKDROP_SRC =
  '/src/assets/images/nova_network_backdrop_1798020293327.jpg';

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function currentTimeLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');

  // Demo configuration state (strictly in React memory; never written to localStorage)
  const [selectedCountry, setSelectedCountry] = useState<CountryNode | null>(
    DEMO_COUNTRIES[0]
  );
  const [ipAddress, setIpAddress] = useState<string>('');
  const [ipCode, setIpCode] = useState<string>('');
  const [redeemInput, setRedeemInput] = useState<string>('');
  const [redeemResult, setRedeemResult] = useState<RedeemResult>(INITIAL_REDEEM);
  const [errors, setErrors] = useState<FormErrors>({});

  // Connection simulation state
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [connectingStep, setConnectingStep] = useState<string>('');
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [simulationOutcome, setSimulationOutcome] =
    useState<SimulationOutcome>('success');
  const [failureReason, setFailureReason] = useState<string>('');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [history, setHistory] = useState<SessionRecord[]>([]);

  // UX feedback state
  const [copiedIp, setCopiedIp] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [backdropFailed, setBackdropFailed] = useState<boolean>(false);

  // Refs for cleanup of async timers
  const connectTimersRef = useRef<number[]>([]);
  const copyTimerRef = useRef<number | null>(null);
  const toastTimersRef = useRef<Record<string, number>>({});

  const clearConnectTimers = useCallback(() => {
    connectTimersRef.current.forEach((id) => window.clearTimeout(id));
    connectTimersRef.current = [];
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current[id];
    if (timer) {
      window.clearTimeout(timer);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = createId();
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
      toastTimersRef.current[id] = timer;
    },
    [dismissToast]
  );

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearConnectTimers();
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      Object.values(toastTimersRef.current).forEach((timer) =>
        window.clearTimeout(timer)
      );
    };
  }, [clearConnectTimers]);

  // Increment live duration timer when simulated connection is active
  useEffect(() => {
    if (status !== 'connected') return;
    const interval = window.setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  // Sync final duration back into the active in-memory session log entry
  useEffect(() => {
    if (!activeSessionId || status !== 'connected') return;
    setHistory((prev) =>
      prev.map((record) =>
        record.id === activeSessionId
          ? { ...record, durationSeconds }
          : record
      )
    );
  }, [activeSessionId, durationSeconds, status]);

  const handleSelectCountry = useCallback(
    (country: CountryNode) => {
      setSelectedCountry(country);
      setErrors((prev) => ({ ...prev, country: undefined }));
      if (status === 'failed') {
        setStatus('disconnected');
        setFailureReason('');
      }
      addToast(
        'info',
        `${country.name} selected`,
        `Sample profile: ${country.city} · ${country.demoIp}`
      );
    },
    [addToast, status]
  );

  const handleSelectFromLocations = useCallback(
    (country: CountryNode) => {
      if (status === 'connected' || status === 'connecting') {
        addToast(
          'info',
          'Disconnect before switching',
          'End the active demo session to load a different country profile.'
        );
        return;
      }
      setSelectedCountry(country);
      setIpAddress(country.demoIp);
      setIpCode(country.demoIpCode);
      setErrors({});
      setStatus('disconnected');
      setFailureReason('');
      setDurationSeconds(0);
      setActiveView('dashboard');
      addToast(
        'success',
        `Loaded ${country.name} demo profile`,
        `${country.demoIp} · Code ${country.demoIpCode}`
      );
    },
    [addToast, status]
  );

  const handleChangeIpAddress = useCallback(
    (value: string) => {
      setIpAddress(value);
      if (errors.ipAddress) {
        setErrors((prev) => ({ ...prev, ipAddress: undefined }));
      }
      if (status === 'failed') {
        setStatus('disconnected');
        setFailureReason('');
      }
    },
    [errors.ipAddress, status]
  );

  const handleChangeIpCode = useCallback(
    (value: string) => {
      setIpCode(value);
      if (errors.ipCode) {
        setErrors((prev) => ({ ...prev, ipCode: undefined }));
      }
      if (status === 'failed') {
        setStatus('disconnected');
        setFailureReason('');
      }
    },
    [errors.ipCode, status]
  );

  const handleChangeRedeemInput = useCallback(
    (value: string) => {
      setRedeemInput(value);
      if (redeemResult.status === 'invalid') {
        setRedeemResult(INITIAL_REDEEM);
      }
    },
    [redeemResult.status]
  );

  const handleApplyRedeem = useCallback(() => {
    const result = validateDemoRedeemCode(redeemInput);
    setRedeemResult(result);
    if (result.status === 'valid') {
      setRedeemInput(result.code);
      addToast('success', 'Redeem code applied', `${result.tierLabel} unlocked for this demo.`);
    } else {
      addToast('error', 'Redeem code invalid', result.message);
    }
  }, [addToast, redeemInput]);

  const handleClearRedeem = useCallback(() => {
    setRedeemInput('');
    setRedeemResult(INITIAL_REDEEM);
    addToast('info', 'Redeem code removed', 'Demo tier reverted to standard.');
  }, [addToast]);

  const handleFillDemoPreset = useCallback(() => {
    const target = selectedCountry ?? DEMO_COUNTRIES[0];
    setSelectedCountry(target);
    setIpAddress(target.demoIp);
    setIpCode(target.demoIpCode);
    setErrors({});
    setFailureReason('');
    if (status === 'failed') {
      setStatus('disconnected');
    }
    addToast(
      'info',
      'Demo fields populated',
      `Ready to simulate ${target.name} (${target.demoIp}).`
    );
  }, [addToast, selectedCountry, status]);

  const validateBeforeConnect = useCallback((): boolean => {
    const nextErrors: FormErrors = {};

    if (!selectedCountry) {
      nextErrors.country = 'Please select a demo country before connecting.';
    }

    const trimmedIp = ipAddress.trim();
    if (!trimmedIp) {
      nextErrors.ipAddress = 'IP address is required to run the demo.';
    } else if (!isValidIpAddress(trimmedIp)) {
      nextErrors.ipAddress = 'Enter a valid IPv4 or IPv6 address.';
    }

    const trimmedCode = ipCode.trim();
    if (!trimmedCode) {
      nextErrors.ipCode = 'IP code is required to run the demo.';
    } else if (!isValidIpCode(trimmedCode)) {
      nextErrors.ipCode = 'Use 4–14 letters, numbers, or hyphens.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }, [ipAddress, ipCode, selectedCountry]);

  const handlePrimaryConnectionAction = useCallback(() => {
    if (status === 'connecting') return;

    if (status === 'connected') {
      clearConnectTimers();
      const finishedDuration = durationSeconds;
      setStatus('disconnected');
      setActiveSessionId(null);
      setConnectingStep('');
      setDurationSeconds(0);
      addToast(
        'info',
        'Demo session disconnected',
        `Ended simulated session after ${finishedDuration}s.`
      );
      return;
    }

    // Validate all required demo inputs before starting simulation
    if (!validateBeforeConnect() || !selectedCountry) {
      addToast(
        'error',
        'Check your configuration',
        'Complete all required demo fields with valid values.'
      );
      return;
    }

    clearConnectTimers();
    setFailureReason('');
    setDurationSeconds(0);
    setStatus('connecting');
    setConnectingStep('Validating demo configuration…');

    const t1 = window.setTimeout(() => {
      setConnectingStep('Simulating handshake sequence…');
    }, 750);

    const t2 = window.setTimeout(() => {
      setConnectingStep('Finalizing demo tunnel state…');
    }, 1500);

    const t3 = window.setTimeout(() => {
      const normalizedCode = ipCode.trim().toUpperCase();
      const shouldFail =
        simulationOutcome === 'failure' ||
        normalizedCode === 'FAIL' ||
        normalizedCode === 'ERR-000';

      const sessionId = createId();
      const baseRecord: SessionRecord = {
        id: sessionId,
        countryCode: selectedCountry.code,
        countryName: selectedCountry.name,
        city: selectedCountry.city,
        ipAddress: ipAddress.trim(),
        ipCode: normalizedCode,
        outcome: shouldFail ? 'failed' : 'connected',
        startedAt: currentTimeLabel(),
        durationSeconds: 0,
        redeemTier:
          redeemResult.status === 'valid'
            ? redeemResult.tierLabel
            : 'Standard Demo',
      };

      setHistory((prev) => [baseRecord, ...prev]);

      if (shouldFail) {
        const reason =
          normalizedCode === 'FAIL' || normalizedCode === 'ERR-000'
            ? `Simulated rejection triggered by test code ${normalizedCode}.`
            : 'Simulated handshake timeout. Switch Demo Outcome to Success to connect.';
        setStatus('failed');
        setFailureReason(reason);
        setConnectingStep('');
        setActiveSessionId(null);
        addToast('error', 'Simulated connection failed', reason);
      } else {
        setStatus('connected');
        setConnectingStep('');
        setActiveSessionId(sessionId);
        addToast(
          'success',
          'Simulated connection active',
          `Demo route via ${selectedCountry.name} (${ipAddress.trim()}). Real IP unchanged.`
        );
      }
    }, 2250);

    connectTimersRef.current = [t1, t2, t3];
  }, [
    addToast,
    clearConnectTimers,
    durationSeconds,
    ipAddress,
    ipCode,
    redeemResult.status,
    redeemResult.tierLabel,
    selectedCountry,
    simulationOutcome,
    status,
    validateBeforeConnect,
  ]);

  const handleCopyIp = useCallback(async () => {
    const trimmed = ipAddress.trim();
    if (!trimmed) {
      addToast('info', 'Nothing to copy', 'Enter a demo IP address first.');
      return;
    }

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(trimmed);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = trimmed;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }

      setCopiedIp(true);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedIp(false), 1800);
      addToast('success', 'IP address copied', `${trimmed} copied to clipboard.`);
    } catch {
      addToast('error', 'Copy unavailable', 'Please copy the IP address manually.');
    }
  }, [addToast, ipAddress]);

  const handleResetConfig = useCallback(() => {
    clearConnectTimers();
    setStatus('disconnected');
    setConnectingStep('');
    setFailureReason('');
    setDurationSeconds(0);
    setActiveSessionId(null);
    setSelectedCountry(null);
    setIpAddress('');
    setIpCode('');
    setRedeemInput('');
    setRedeemResult(INITIAL_REDEEM);
    setErrors({});
    setCopiedIp(false);
    addToast(
      'info',
      'Configuration reset',
      'All demo fields and session timers have been cleared.'
    );
  }, [addToast, clearConnectTimers]);

  const handleResetAll = useCallback(() => {
    handleResetConfig();
    setSimulationOutcome('success');
    setHistory([]);
    setActiveView('dashboard');
  }, [handleResetConfig]);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    addToast('info', 'Activity cleared', 'All in-memory session records removed.');
  }, [addToast]);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#050914] text-slate-100">
      {/* Subtle atmospheric dark navy world-map backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {!backdropFailed ? (
          <img
            src={BACKDROP_SRC}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="h-full w-full object-cover object-center opacity-35"
          />
        ) : null}
        {/* Measured scrim ensuring crisp WCAG AA legibility across all panels */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 22% 18%, rgba(37, 99, 235, 0.16) 0%, transparent 45%), radial-gradient(circle at 82% 76%, rgba(6, 182, 212, 0.10) 0%, transparent 44%), linear-gradient(180deg, rgba(5, 9, 20, 0.62) 0%, rgba(5, 9, 20, 0.84) 55%, rgba(5, 9, 20, 0.96) 100%)',
          }}
        />
      </div>

      {/* Foreground application shell */}
      <div className="relative z-10 flex min-h-screen flex-col">
        <Header
          activeView={activeView}
          onChangeView={setActiveView}
          onResetAll={handleResetAll}
          activityCount={history.length}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-10">
          {activeView === 'dashboard' ? (
            <div className="space-y-6">
              {/* Clean dashboard heading + honest simulation notice */}
              <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-5 md:flex-row md:items-end">
                <div>
                  <h1 className="text-balance text-2xl font-semibold tracking-tight text-white sm:text-[30px]">
                    NOVA VPN Dashboard
                  </h1>
                  <p className="mt-1 max-w-xl text-sm text-slate-400">
                    Interactive interface simulation for testing country nodes,
                    demo IP parameters, and redeem codes.
                  </p>
                </div>

                <div className="inline-flex items-center gap-2 text-xs text-cyan-200/90 md:text-right">
                  <Info className="h-3.5 w-3.5 shrink-0 text-cyan-400" aria-hidden="true" />
                  <span>
                    Simulation only · Does not create a real VPN or alter your IP
                  </span>
                </div>
              </div>

              {/* Balanced 2-column primary control deck */}
              <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <ConnectionStage
                    status={status}
                    connectingStep={connectingStep}
                    durationSeconds={durationSeconds}
                    selectedCountry={selectedCountry}
                    ipAddress={ipAddress}
                    simulationOutcome={simulationOutcome}
                    onChangeSimulationOutcome={setSimulationOutcome}
                    onPrimaryAction={handlePrimaryConnectionAction}
                    failureReason={failureReason}
                  />
                </div>

                <div className="lg:col-span-7">
                  <ConfigForm
                    countries={DEMO_COUNTRIES}
                    selectedCountry={selectedCountry}
                    ipAddress={ipAddress}
                    ipCode={ipCode}
                    redeemInput={redeemInput}
                    redeemResult={redeemResult}
                    errors={errors}
                    status={status}
                    onSelectCountry={handleSelectCountry}
                    onChangeIpAddress={handleChangeIpAddress}
                    onChangeIpCode={handleChangeIpCode}
                    onChangeRedeemInput={handleChangeRedeemInput}
                    onApplyRedeem={handleApplyRedeem}
                    onClearRedeem={handleClearRedeem}
                    onFillDemoPreset={handleFillDemoPreset}
                    onResetConfig={handleResetConfig}
                  />
                </div>
              </div>

              {/* Dedicated Connection Information Card */}
              <ConnectionInfoCard
                selectedCountry={selectedCountry}
                ipAddress={ipAddress}
                ipCode={ipCode}
                status={status}
                durationSeconds={durationSeconds}
                redeemResult={redeemResult}
                copiedIp={copiedIp}
                onCopyIp={handleCopyIp}
              />
            </div>
          ) : null}

          {activeView === 'locations' ? (
            <LocationsView
              countries={DEMO_COUNTRIES}
              selectedCountry={selectedCountry}
              onSelectForDashboard={handleSelectFromLocations}
            />
          ) : null}

          {activeView === 'activity' ? (
            <ActivityView
              history={history}
              onClearHistory={handleClearHistory}
              onGoToDashboard={() => setActiveView('dashboard')}
            />
          ) : null}
        </main>

        {/* Quiet, honest footer */}
        <footer className="border-t border-white/[0.07] bg-[#040710]/70">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
            <span>NOVA VPN · Interactive UI Demonstration</span>
            <span>
              No backend · No real tunneling · No sensitive browser storage
            </span>
          </div>
        </footer>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
