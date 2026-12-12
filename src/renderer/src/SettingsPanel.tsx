import { useEffect, useState } from 'react'
import type { Settings } from '../../shared/settings'

const colorSchemes: Record<Settings['theme'], string> = {
  system: 'light dark',
  light: 'light',
  dark: 'dark'
}

const editors: Record<Settings['editor'], string> = {
  vscode: 'VS Code',
  'vscode-insiders': 'VS Code Insiders',
  cursor: 'Cursor',
  windsurf: 'Windsurf',
  vscodium: 'VSCodium'
}

export function SettingsPanel() {
  const [settings, setSettings] = useState<Settings>()

  useEffect(() => {
    window.mnemosyne.getSettings().then(setSettings)
  }, [])

  useEffect(() => {
    if (settings) document.documentElement.style.colorScheme = colorSchemes[settings.theme]
  }, [settings])

  if (!settings) return null

  return (
    <div className="settings">
      <label>
        Theme
        <select
          value={settings.theme}
          onChange={async (event) =>
            setSettings(
              await window.mnemosyne.updateSettings({
                theme: event.target.value as Settings['theme']
              })
            )
          }
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <label>
        Editor
        <select
          value={settings.editor}
          onChange={async (event) =>
            setSettings(
              await window.mnemosyne.updateSettings({
                editor: event.target.value as Settings['editor']
              })
            )
          }
        >
          {Object.entries(editors).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
