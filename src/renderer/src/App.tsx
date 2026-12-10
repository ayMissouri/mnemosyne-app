import { useState } from 'react'

export function App() {
  const [reply, setReply] = useState<string>()

  async function pingMain() {
    setReply(await window.mnemosyne.ping('hello from the renderer'))
  }

  return (
    <main>
      <h1>Mnemosyne</h1>
      <button onClick={pingMain}>Ping the main process</button>
      {reply && <p>{reply}</p>}
    </main>
  )
}
