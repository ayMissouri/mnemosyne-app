import { createSdkMcpServer, tool } from '@anthropic-ai/claude-agent-sdk'
import { join } from 'node:path'
import { z } from 'zod'

export type Screens = { showResume(track: string): Promise<boolean> }

export type AskLearner = (question: string) => Promise<string | undefined>

const trackName = /^(?!\.{1,2}$)[\w.-]+$/

function reply(text: string, isError = false) {
  return { content: [{ type: 'text' as const, text }], ...(isError && { isError }) }
}

export async function updateResume(repo: string | undefined, track: string, screens: Screens) {
  if (!repo)
    return reply('No track is open in the app, so there is no resume screen to show.', true)
  if (!trackName.test(track)) {
    return reply('Give the track folder name inside .mnemosyne, such as go-testing.', true)
  }
  if (!(await screens.showResume(join(repo, '.mnemosyne', track)))) {
    return reply(
      `There is no track called ${track} in this repo yet. Write its MISSION.md first.`,
      true
    )
  }
  return reply(`The resume screen for ${track} is up to date and in front of the learner.`)
}

export async function askLearner(question: string, ask: AskLearner) {
  const answer = await ask(question)
  return answer === undefined
    ? reply('The conversation ended before the learner answered.', true)
    : reply(answer)
}

export function appTools(repo: string | undefined, screens: Screens, ask: AskLearner) {
  return createSdkMcpServer({
    name: 'mnemosyne',
    version: '1.0.0',
    tools: [
      tool(
        'update_resume',
        "Bring a track's resume screen in front of the learner, refreshed from MISSION.md, NOTES.md and the learning records. Call it after changing any of those files.",
        {
          track: z.string().describe('The track folder name inside .mnemosyne, such as go-testing')
        },
        ({ track }) => updateResume(repo, track, screens)
      ),
      tool(
        'ask_learner',
        'Ask the learner a free-text question in the chat and wait for their answer. Use it whenever you need an answer before going on, such as interview questions, instead of ending your reply with a question.',
        { question: z.string().describe('The question, as the learner should read it') },
        ({ question }) => askLearner(question, ask)
      )
    ]
  })
}
