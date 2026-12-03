// Import / export / storage. Files are read with FileReader in the browser; nothing is uploaded.
import { useRef, useState } from 'react';
import { Notice } from '../components/ui';
import { parseDatasetJson, type FieldError } from '../engine/validate';
import { useStore } from '../state/store';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataPage() {
  const store = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [persist, setPersist] = useState(false);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const onFile = async (file: File) => {
    setMessage(null);
    const text = await file.text();
    const v = parseDatasetJson(text);
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setErrors([]);
    store.importDataset(v.dataset, persist);
    setMessage(
      `Am importat ${v.dataset.cases.length} cazuri din „${file.name}”. ${persist ? 'Datele sunt salvate în acest browser.' : 'Datele sunt doar în memorie — se pierd la reîncărcarea paginii.'}${
        v.warnings.length ? ` Avertismente: ${v.warnings.map((w) => w.message).join('; ')}.` : ''
      }`,
    );
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <>
      <div className="page-head">
        <h1>Date</h1>
        <p className="lead">Datele tale sunt incluse în site. Poți importa un alt fișier local, exporta modificările sau șterge datele salvate.</p>
      </div>

      <Notice tone="info" title="Confidențialitate:">
        Fișierul este citit direct în browser. Nu este trimis nicăieri, nu există server, analytics sau cookie-uri. Datele rămân în acest browser
        doar dacă bifezi salvarea; nu se sincronizează între dispozitive.
      </Notice>

      <section className="section card">
        <h2>Import JSON</h2>
        <p className="muted">Format: schemaVersion 1, EUR, cu lista „cases”, „comparisonGroups” și „strategyGroups” (vezi README).</p>
        <label className="check">
          <input type="checkbox" checked={persist} onChange={(e) => setPersist(e.target.checked)} />
          Salvează datele importate în acest browser (localStorage)
        </label>
        <div className="inline-form">
          <label className="file">
            Alege fișierul
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        </div>
        {message && (
          <p role="status" className="ok-msg">
            ✓ {message}
          </p>
        )}
        {errors.length > 0 && (
          <div role="alert" className="notice notice-error">
            <span className="notice-icon" aria-hidden="true">⛔</span>
            <div>
              <strong>Fișierul nu a fost importat.</strong> Datele curente au rămas neschimbate.
              <ul className="errors">
                {errors.slice(0, 20).map((e, i) => (
                  <li key={i}>
                    {e.path ? `${e.path}: ` : ''}
                    {e.message}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <section className="section card">
        <h2>Export</h2>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => download('investitii-cu-modificari.json', store.exportJson(true))}>
            Exportă (cu modificările)
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => download('investitii-original.json', store.exportJson(false))}>
            Exportă originalul
          </button>
        </div>
      </section>

      <section className="section card">
        <h2>Stocare locală</h2>
        <p>
          Set de date curent: <strong>{store.isBuiltin ? 'datele incluse în site' : 'importat local'}</strong>. Salvat în browser:{' '}
          <strong>{store.persisted ? 'da' : 'nu'}</strong>.
        </p>
        <div className="btn-row">
          {!store.isBuiltin && (
            <button type="button" className="btn btn-ghost" onClick={() => store.setPersist(!store.persisted)}>
              {store.persisted ? 'Nu mai salva în browser' : 'Salvează în browser'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              store.clearStorage();
              setMessage('Datele salvate au fost șterse din browser.');
            }}
          >
            Șterge datele salvate
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              store.loadBuiltin();
              setMessage('Am revenit la datele incluse în site.');
            }}
            disabled={store.isBuiltin}
          >
            Revino la datele incluse în site
          </button>
        </div>
      </section>
    </>
  );
}
