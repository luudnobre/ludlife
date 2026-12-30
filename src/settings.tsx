import { hasData } from './finance/data'
import { useState, useRef, useLayoutEffect } from 'react'
import { Download, Upload, Check, Moon, Sun, LogOut } from 'lucide-react'
import { AREAS, blank, palette, type Life } from './model'
import { api, backup, restore } from './storage'
import { Title, useLife } from './common'

export function theme(p: Life['profile']) {
  const el = document.documentElement
  el.dataset.theme = p.palette
  el.dataset.mode = p.dark ? 'dark' : 'light'
  el.style.setProperty('--light', String(p.brightness / 100))
  el.style.setProperty('--glow', String(p.glow / 100))
  el.style.setProperty('--size', p.font + '%')
  el.classList.toggle('still', !p.motion)
  el.classList.toggle('pulse', p.pulse && p.glow > 0)
}
export function Settings() {
  const { s, user, change, busy, notify } = useLife()
  const [p, set] = useState(s.profile),
    [areas, setAreas] = useState(s.areas),
    [wait, start] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    theme(p)
    return () => theme(s.profile)
  }, [p, s.profile])
  function patch(o: Partial<typeof p>) {
    set({ ...p, ...o })
  }
  async function bring(f: File) {
    start(true)
    try {
      const { data, files } = await restore(f)
      const preserve = hasData(s.finance) && !hasData(data.finance)
      if (preserve) data.finance = s.finance
      if (
        !confirm(
          'Substituir os dados atuais por este backup com ' +
            data.goals.length +
            ' metas e ' +
            data.visions.length +
            ' sonhos? ' +
            (preserve
              ? 'O arquivo não tem finanças. Vou manter as finanças atuais. '
              : 'As finanças serão substituídas pelos ' +
                data.finance.moves.length +
                ' lançamentos e ' +
                data.finance.books.length +
                ' cadastros do arquivo. ') +
            'Faça uma cópia antes de continuar.',
        )
      )
        return
      if (await change((d) => Object.assign(d, data), 'Backup restaurado', files)) {
        set(data.profile)
        setAreas(data.areas)
      }
    } catch {
      notify('Não foi possível ler o backup. Escolha um arquivo original do Lud Life.')
    } finally {
      start(false)
    }
  }
  return (
    <div className="stack">
      <Title name="Ajustes" sub="Meu espaço" />
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          change((d) => {
            d.profile = p
            d.areas = areas
          }, 'Preferências salvas')
        }}
      >
        <div className="grid">
          <section className="card stack">
            <h2>Aparência</h2>
            <label>
              Como quer ser chamada?
              <input
                required
                maxLength={30}
                value={p.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <div className="tabs">
              {[false, true].map((d) => (
                <button
                  type="button"
                  key={String(d)}
                  aria-pressed={p.dark === d}
                  onClick={() => patch({ dark: d })}
                >
                  {d ? (
                    <>
                      <Moon /> Escuro
                    </>
                  ) : (
                    <>
                      <Sun /> Claro
                    </>
                  )}
                </button>
              ))}
            </div>
            <div className="swatches">
              {(Object.keys(palette) as Array<keyof typeof palette>).map((k) => (
                <button
                  type="button"
                  aria-pressed={p.palette === k}
                  key={k}
                  onClick={() => patch({ palette: k })}
                >
                  <span className={k}>{p.palette === k && <Check />}</span>
                  {palette[k]}
                </button>
              ))}
            </div>
            <label>
              Luz da interface · {p.brightness}%
              <input
                type="range"
                min={85}
                max={110}
                value={p.brightness}
                onChange={(e) => patch({ brightness: +e.target.value })}
              />
            </label>
            <label>
              Tamanho das letras · {p.font}%
              <input
                type="range"
                min={95}
                max={125}
                step={5}
                value={p.font}
                onChange={(e) => patch({ font: +e.target.value })}
              />
            </label>
            <label>
              Brilho LED nos destaques · {p.glow}%
              <input
                type="range"
                value={p.glow}
                onChange={(e) => patch({ glow: +e.target.value })}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={p.motion}
                onChange={(e) => patch({ motion: e.target.checked })}
              />{' '}
              Permitir animações suaves
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={p.pulse}
                disabled={!p.motion}
                onChange={(e) =>
                  patch({
                    pulse: e.target.checked,
                    glow: e.target.checked && !p.glow ? 55 : p.glow,
                  })
                }
              />{' '}
              Pulsação lenta do LED
            </label>
            <p className="muted">
              O movimento reduzido do aparelho tem prioridade. A luz só muda dentro da página.
            </p>
          </section>
          <section className="card stack">
            <h2>Minhas áreas</h2>
            <p className="muted">
              Escolha um emoji e um nome para cada uma. A posição e os atributos da personagem
              continuam os mesmos.
            </p>
            {AREAS.map((a, i) => (
              <div className="row" key={a}>
                <label className="emoji-input">
                  Emoji
                  <input
                    aria-label={'Emoji ' + (i + 1)}
                    required
                    maxLength={12}
                    value={areas[a].icon}
                    onChange={(e) =>
                      setAreas({ ...areas, [a]: { ...areas[a], icon: e.target.value } })
                    }
                  />
                </label>
                <label>
                  Área {i + 1}
                  <input
                    required
                    maxLength={25}
                    value={areas[a].name}
                    onChange={(e) =>
                      setAreas({ ...areas, [a]: { ...areas[a], name: e.target.value } })
                    }
                  />
                </label>
              </div>
            ))}
          </section>
        </div>
        <div className="row wrap">
          <button type="submit" className="btn primary" disabled={busy || wait}>
            Salvar ajustes
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              set(s.profile)
              setAreas(s.areas)
            }}
          >
            Descartar alterações
          </button>
        </div>
      </form>
      <section className="card stack compact">
        <h2>Meus dados</h2>
        <p className="muted">
          {api
            ? 'Conta conectada ao Supabase.'
            : 'Modo local. Os dados ficam apenas neste navegador.'}{' '}
          O backup inclui finanças, anotações e fotos privadas. Guarde em local seguro, fora da
          pasta do projeto. Importar substitui o diário atual. Cópias sem dados financeiros mantêm
          as finanças existentes.
        </p>
        <div className="row wrap">
          <button
            className="btn quiet"
            disabled={wait || busy}
            onClick={async () => {
              start(true)
              try {
                await backup(user, s)
              } catch {
                notify('Backup incompleto. Confira se todas as fotos estão disponíveis.')
              } finally {
                start(false)
              }
            }}
          >
            <Download /> Exportar backup
          </button>
          <input
            type="file"
            accept=".json"
            hidden
            ref={input}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) bring(f)
            }}
          />
          <button
            className="btn quiet"
            disabled={busy || wait}
            onClick={() => input.current?.click()}
          >
            <Upload /> Importar backup
          </button>
          {s.example && (
            <button
              className="btn quiet danger"
              disabled={busy || wait}
              onClick={async () => {
                if (
                  confirm(
                    'Apagar o diário de exemplo inteiro, inclusive alterações suas, e começar do zero?',
                  )
                ) {
                  const data = blank(s.profile.name)
                  if (await change((d) => Object.assign(d, data), 'Diário iniciado')) {
                    set(data.profile)
                    setAreas(data.areas)
                  }
                }
              }}
            >
              Começar do zero
            </button>
          )}
          {api && (
            <button
              className="btn quiet"
              disabled={busy || wait}
              onClick={() => api?.auth.signOut({ scope: 'local' })}
            >
              <LogOut />
              Sair
            </button>
          )}
        </div>
        {wait && <p role="status">Preparando os arquivos…</p>}
      </section>
    </div>
  )
}
