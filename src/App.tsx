import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Carrega } from './components/ui'
import { obtenirWorkspace, unirEspai } from './lib/accions'
import { ListDetailPage } from './pages/ListDetailPage'
import { ListsPage } from './pages/ListsPage'
import { Onboarding } from './pages/Onboarding'
import { ProductDetailPage } from './pages/ProductDetailPage'
import { ProductsPage } from './pages/ProductsPage'
import { SettingsPage } from './pages/SettingsPage'
import { StoresPage } from './pages/StoresPage'

function Inici() {
  const ws = useLiveQuery(async () => (await obtenirWorkspace()) ?? null, [])
  if (ws === undefined) return <Carrega />
  if (!ws) return <Onboarding />
  return <Navigate to={`/w/${ws.codi}`} replace />
}

function Espai() {
  const { codi = '' } = useParams()
  const ws = useLiveQuery(async () => (await obtenirWorkspace()) ?? null, [])
  const [estat, setEstat] = useState<'comprovant' | 'ok' | 'no'>('comprovant')
  const [missatge, setMissatge] = useState('')

  useEffect(() => {
    if (ws === undefined) return
    if (ws && ws.codi === codi) {
      setEstat('ok')
      return
    }
    let actiu = true
    setEstat('comprovant')
    setMissatge('')
    void (async () => {
      const res = await unirEspai(codi)
      if (!actiu) return
      if (res.ws && res.ws.codi === codi) {
        setEstat('ok')
      } else {
        setMissatge(res.motiu ?? 'Aquest enllaç no correspon a cap espai disponible.')
        setEstat('no')
      }
    })()
    return () => {
      actiu = false
    }
  }, [ws, codi])

  if (ws === undefined || estat === 'comprovant') {
    return <Carrega text="Connectant amb l'espai…" />
  }
  if (estat === 'ok' && ws && ws.codi === codi) {
    return <Layout ws={ws} />
  }
  return <Onboarding codiInicial={codi} missatgeInicial={missatge} />
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Inici />} />
        <Route path="/w/:codi" element={<Espai />}>
          <Route index element={<ListsPage />} />
          <Route path="llista/:listId" element={<ListDetailPage />} />
          <Route path="productes" element={<ProductsPage />} />
          <Route path="producte/:productId" element={<ProductDetailPage />} />
          <Route path="supermercats" element={<StoresPage />} />
          <Route path="ajustos" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
