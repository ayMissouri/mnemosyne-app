import { Sidebar } from './Sidebar'
import { ThemePicker } from './ThemePicker'

export function App() {
  return (
    <div className="layout">
      <Sidebar />
      <main>
        <h1>Mnemosyne</h1>
        <ThemePicker />
      </main>
    </div>
  )
}
