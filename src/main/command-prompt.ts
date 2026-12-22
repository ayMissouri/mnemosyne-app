import { BrowserWindow, dialog, type MessageBoxOptions, type WebContents } from 'electron'
import type { CommandAnswer, CommandRules } from './bash-commands'
import { approveCommand, approvedCommands } from './command-approvals'
import { commandsFile } from './paths'

const answers: CommandAnswer[] = ['no', 'once', 'always']

const prompts = {
  claude: {
    message: 'Claude wants to run a command',
    reason:
      'On its own, Claude can only run read-only git commands. Allow this if it is how you run your tests.'
  },
  exercise: {
    message: "Run this exercise's tests?",
    reason:
      "The command comes from the exercise's README, which Claude wrote. Allow it if it is how you run your tests."
  }
}

export function commandRules(
  repo: string,
  owner: () => WebContents | undefined,
  asking: keyof typeof prompts = 'claude'
): CommandRules {
  const prompt = prompts[asking]
  return {
    isApproved: async (command) => (await approvedCommands(commandsFile(), repo)).includes(command),
    approve: (command) => approveCommand(commandsFile(), repo, command),
    ask: async (command) => {
      const options: MessageBoxOptions = {
        type: 'question',
        message: prompt.message,
        detail: `${command}\n\nin ${repo}\n\n${prompt.reason}`,
        buttons: ["Don't allow", 'Allow once', 'Always allow in this repo'],
        defaultId: 0,
        cancelId: 0,
        noLink: true
      }
      const contents = owner()
      const window = contents && BrowserWindow.fromWebContents(contents)
      const { response } = window
        ? await dialog.showMessageBox(window, options)
        : await dialog.showMessageBox(options)
      return answers[response] ?? 'no'
    }
  }
}
