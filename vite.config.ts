import { defineConfig, loadEnv } from 'vite'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const url = env.VITE_SUPABASE_URL,
    key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (Object.values(env).some((x) => /sb_secret_|service_role|^eyJ/.test(x)))
    throw Error('Remova as chaves privadas ou antigas. Use a chave sb_publishable_ do Supabase.')
  if (
    (url || key || process.env.VERCEL) &&
    (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url || '') ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key || ''))
  )
    throw Error(
      'Confira VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Use os dois valores do mesmo projeto, sem aspas nem espaços.',
    )
  return {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'supabase', test: /node_modules[\\/]@supabase/ },
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            ],
          },
        },
      },
    },
    server: { port: 5173, strictPort: true },
  }
})
