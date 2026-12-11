import { useEffect, useState } from 'react'
import type { Settings } from '../../shared/settings'

const colorSchemes: Record<Settings['theme'], string> = {
  system: 'light dark',
  light: 'light',
  dark: 'dark'
}

export function App() {
  const [settings, setSettings] = useState<Settings>()

  useEffect(() => {
    window.mnemosyne.getSettings().then(setSettings)
  }, [])

  useEffect(() => {
    if (settings) document.documentElement.style.colorScheme = colorSchemes[settings.theme]
  }, [settings])

  async function changeTheme(theme: Settings['theme']) {
    setSettings(await window.mnemosyne.updateSettings({ theme }))
  }

  return (
    <main>
      <h1>Mnemosyne</h1>
      {settings && (
        <label>
          Theme{' '}
          <select
            value={settings.theme}
            onChange={(event) => changeTheme(event.target.value as Settings['theme'])}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      )}
    </main>
  )
}
