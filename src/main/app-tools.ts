import { createSdkMcpServer, tool } from '@anthropic-ai/claude-agent-sdk'
import { join } from 'node:path'
import { z } from 'zod'

export type ShowResult = 'shown' | 'no-track' | 'no-lesson'

export type Screens = { showTrack(track: string, lesson?: string): Promise<ShowResult> }

export type AskLearner = (question: string) => Promise<string | undefined>

const trackName = /^(?!\.{1,2}$)[\w.-]+$/
const lessonName = /^[\w-][\w.-]*\.html$/

function reply(text: string, isError = false) {
  return { content: [{ type: 'text' as const, text }], ...(isError && { isError }) }
}

export async function updateResume(repo: string | undefined, track: string, screens: Screens) {
  if (!repo)
    return reply('No track is open in the app, so there is no resume screen to show.', true)
  if (!trackName.test(track)) {
    return reply('Give the track folder name inside .mnemosyne, such as go-testing.', true)
  }
  if ((await screens.showTrack(join(repo, '.mnemosyne', track))) !== 'shown') {
    return reply(
      `There is no track called ${track} in this repo yet. Write its MISSION.md first.`,
      true
    )
  }
  return reply(`The resume screen for ${track} is up to date and in front of the learner.`)
}

export async function showLesson(
  repo: string | undefined,
  track: string,
  lesson: string,
  screens: Screens
) {
  if (!repo)
    return reply('No track is open in the app, so there is nowhere to show a lesson.', true)
  if (!trackName.test(track)) {
    return reply('Give the track folder name inside .mnemosyne, such as go-testing.', true)
  }
  if (!lessonName.test(lesson)) {
    return reply(
      "Give the lesson's file name in the track's lessons folder, such as 0003-closures.html.",
      true
    )
  }
  const result = await screens.showTrack(join(repo, '.mnemosyne', track), lesson)
  if (result === 'no-track') return reply(`There is no track called ${track} in this repo.`, true)
  if (result === 'no-lesson') {
    return reply(`There is no lesson called ${lesson} in the lessons folder of ${track}.`, true)
  }
  return reply(`${lesson} is open in front of the learner.`)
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
        'show_lesson',
        "Open a lesson in the app's lesson viewer, in front of the learner. Call it once a new lesson is saved, instead of telling the learner where to find it.",
        {
          track: z.string().describe('The track folder name inside .mnemosyne, such as go-testing'),
          lesson: z
            .string()
            .describe(
              "The lesson's file name in the track's lessons folder, such as 0003-closures.html"
            )
        },
        ({ track, lesson }) => showLesson(repo, track, lesson, screens)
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
