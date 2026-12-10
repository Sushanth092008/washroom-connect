import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { TEN_OBSERVATIONS } from '../types/washroom';
import { Button } from './ui';

const WINDOWS_SETUP_COMMANDS = `cd WashroomConnect
python --version
python -m venv venv
venv\\Scripts\\activate
pip install -r requirements.txt
set ADMIN_EMAIL=admin@campus-demo.edu
set ADMIN_PASSWORD=<your-secure-password>
python seed.py
python app.py
# Open http://127.0.0.1:5000 in your browser

# Run all automated pytest tests:
pytest -v`;

export function AcademicDocsView() {
  const [copied, setCopied] = useState(false);

  const handleCopyCommands = async () => {
    try {
      await navigator.clipboard.writeText(WINDOWS_SETUP_COMMANDS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="space-y-7 max-w-4xl">
      <div>
        <h1 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C2026]">
          Python Flask Backend &amp; IPS Project Guide
        </h1>
        <p className="mt-1.5 text-[14px] leading-[1.6] text-[#4B5260]">
          Setup commands and file overview for running the standalone Python Flask and SQLite
          project locally on Windows in Visual Studio Code.
        </p>
      </div>

      {/* Honest Runtime Note */}
      <section className="rounded-lg p-5 sm:p-6 bg-[#FFF8F3] border border-[#F47721]/35 space-y-2">
        <p className="font-display text-[15px] font-bold text-[#1C2026]">
          Architecture Note: Live Preview vs. Standalone Python Flask Project
        </p>
        <p className="text-[14px] leading-[1.6] text-[#4B5260]">
          Google AI Studio Build mode runs a Node.js server on port 3000 to display this live
          React and SQLite preview. The required{' '}
          <strong className="text-[#1C2026]">Python 3 + Flask + SQLite + pytest</strong> academic
          project lives independently in the{' '}
          <span className="font-mono text-[#1C2026] font-medium">WashroomConnect/</span> folder and
          runs directly in Visual Studio Code on Windows.
        </p>
      </section>

      {/* Exact Windows Setup Commands */}
      <section className="wc-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-[17px] font-bold text-[#1C2026]">
            Windows Setup &amp; Run Commands (VS Code Terminal)
          </h2>
          <Button variant="secondary" size="sm" onClick={handleCopyCommands}>
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#157347]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Commands
              </>
            )}
          </Button>
        </div>

        <pre className="p-4 sm:p-5 rounded-lg bg-[#1C2026] text-[#F4F2EE] font-mono text-[13px] overflow-x-auto leading-[1.75]">
          {WINDOWS_SETUP_COMMANDS}
        </pre>
      </section>

      {/* Standalone Flask Project Files */}
      <section className="wc-card p-6 space-y-4">
        <h2 className="font-display text-[17px] font-bold text-[#1C2026]">
          Standalone Python Flask Project Structure
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
          <div className="space-y-1.5 font-mono text-[#1C2026]">
            <p>WashroomConnect/app.py</p>
            <p>WashroomConnect/wsgi.py</p>
            <p>WashroomConnect/config.py</p>
            <p>WashroomConnect/database.py</p>
            <p>WashroomConnect/validation.py</p>
            <p>WashroomConnect/seed.py</p>
            <p>WashroomConnect/requirements.txt</p>
            <p>WashroomConnect/README.md</p>
            <p>WashroomConnect/routes/auth.py</p>
            <p>WashroomConnect/routes/washrooms.py</p>
            <p>WashroomConnect/routes/complaints.py</p>
            <p>WashroomConnect/routes/admin.py</p>
          </div>
          <div className="space-y-1.5 font-mono text-[#1C2026]">
            <p>WashroomConnect/templates/*.html (8 screens)</p>
            <p>WashroomConnect/static/css/style.css</p>
            <p>WashroomConnect/static/js/app.js</p>
            <p>WashroomConnect/static/js/dashboard.js</p>
            <p>WashroomConnect/static/js/admin.js</p>
            <p>WashroomConnect/tests/conftest.py</p>
            <p>WashroomConnect/tests/test_auth.py</p>
            <p>WashroomConnect/tests/test_washrooms.py</p>
            <p>WashroomConnect/tests/test_complaints.py</p>
            <p>WashroomConnect/docs/IPS_ACADEMIC_DOCUMENTATION.md</p>
            <p>WashroomConnect/docs/VIVA_DEMONSTRATION_GUIDE.md</p>
          </div>
        </div>
      </section>

      {/* Ten Research Findings & Predefined Issue Categories */}
      <section className="wc-card p-6 space-y-4">
        <h2 className="font-display text-[17px] font-bold text-[#1C2026]">
          Campus Research Findings &amp; Predefined Issue Categories
        </h2>
        <p className="text-[13.5px] leading-[1.6] text-[#4B5260]">
          Our IPS campus research identified ten real-world facility challenges. In Washroom
          Connect, these findings are implemented as ten predefined maintenance issue categories
          that students independently select when submitting a report.
        </p>
        <div className="divide-y divide-[#E5E2DC]">
          {TEN_OBSERVATIONS.map((cat) => (
            <div key={cat.id} className="py-3.5 flex items-start justify-between gap-4">
              <div>
                <p className="text-[14px] font-semibold text-[#1C2026]">
                  Issue Category {String(cat.id).padStart(2, '0')}: {cat.name}
                  {cat.isPrimaryObservation ? (
                    <span className="text-[#C4550C]"> (Primary Research Finding — Observation 6)</span>
                  ) : null}
                </p>
                <p className="text-[13px] text-[#4B5260] mt-0.5 leading-[1.55]">
                  {cat.description}{' '}
                  <span className="text-[#1C2026] font-medium">
                    Recommended Priority: {cat.suggestedPriority}.
                  </span>
                </p>
              </div>
              <span className="text-[12px] font-medium text-[#157347] whitespace-nowrap shrink-0">
                Implemented
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
