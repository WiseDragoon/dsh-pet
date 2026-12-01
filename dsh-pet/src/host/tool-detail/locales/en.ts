/**
 * 工具详情气泡文案的英文版：与中文逐键对齐、每种说法句数相同；带目标的句子去掉 {target} 后不超过 20 个字符，
 * 目标取满 20 码点时整句仍落在 TASK_TEXT_MAX 以内，不会被截断。
 */
import type { ToolDetailCopy } from './zh.ts';

const FILE_COPY: readonly string[] = ['Peeking into {target}~', "What's in {target}?", 'Let me read {target}'];

const WRITE_COPY: readonly string[] = ['Writing into {target}', '{target}, coming right up', 'Spicing up {target}~'];

const EDIT_COPY: readonly string[] = ['{target} needs a tweak', 'Let me fix up {target}', 'Patching {target}~'];

const GLOB_COPY: readonly string[] = ['Where are {target} hiding?', 'Looking for {target}', 'Any {target} around?'];

const GREP_COPY: readonly string[] = ['Where is {target} hiding?', 'Searching for {target}', 'Hunting down {target}~'];

const PRESENT_COPY: readonly string[] = ['Look, {target}!', 'Here, {target} for you', 'Ta-da, {target}~'];

const SKILL_COPY: readonly string[] = ['New trick: {target}', 'Learning {target}~', 'Gotta remember {target}'];

const SUBAGENT_COPY: readonly string[] = [
  'Calling a helper: {target}',
  'Helper, check {target}!',
  'Handing off {target}~',
];

const CD_COPY: readonly string[] = ['Moving over a bit', 'Hopping to that folder', 'New spot, back to work'];

const LS_COPY: readonly string[] = ["What's in here?", "What's on this level?", 'Rummaging around here'];

const CAT_COPY: readonly string[] = ["Let's see the contents", "What's written inside?", 'Reading this one~'];

const MKDIR_COPY: readonly string[] = ['Making a new folder', 'Clearing some room', 'Opening a new folder'];

const RM_COPY: readonly string[] = ['Tossing the junk', 'Bye-bye to this one', 'Cleaning these up'];

const MV_COPY: readonly string[] = ['Moving stuff around', 'A new home for this', 'Scooting it over there'];

const CP_COPY: readonly string[] = ['Making a copy~', 'A spare copy, just in case', 'One more backup'];

const CURL_COPY: readonly string[] = ['Anyone home at that API?', 'Knock knock, you there?', 'Pinging that address'];

const CHECKOUT_COPY: readonly string[] = ['Hopping to that branch', 'Switching branches~', 'Taking another path'];

export const en: ToolDetailCopy = {
  tools: {
    read: { lines: FILE_COPY, short: 'Reading some code~' },
    read_image: {
      lines: ['Let me see {target}~', 'What pic is {target}?', 'Ooh, {target}! Lemme look'],
      short: "What's in this picture?",
    },
    write: { lines: WRITE_COPY, short: 'Writing something down~' },
    edit: { lines: EDIT_COPY, short: 'Time for a little fix' },
    str_replace_editor: { lines: EDIT_COPY, short: 'Time for a little fix' },
    glob: { lines: GLOB_COPY, short: 'Hunting for files~' },
    grep: { lines: GREP_COPY, short: 'Digging around~' },
    present: { lines: PRESENT_COPY, short: 'Got something to show you' },
    skill: { lines: SKILL_COPY, short: 'Learning a new trick~' },
    subagent: { lines: SUBAGENT_COPY, short: 'Calling in a helper~' },
    subagent_fork: { lines: SUBAGENT_COPY, short: 'Calling in a helper~' },
    workflow: {
      lines: ['Lining up the work, go!', 'Scheduling a few things~', 'One thing at a time~'],
      short: 'Sorting out the work~',
    },
    web_search: {
      lines: ['Let me look up {target}', 'Searching the web: {target}', 'Off to search {target}'],
      short: 'Checking online~',
    },
    web_fetch: {
      lines: ['Visiting {target}~', 'Browsing {target}', "What's on {target}?"],
      short: 'Browsing the web~',
    },
  },
  unknownTool: 'What does this tool do?',
  commandFallback: ['Running {cmd}~', '{cmd} is on it!', 'Putting {cmd} to work'],
  commandNameTooLong: 'Running a command~',
  commands: {
    cd: CD_COPY,
    'set-location': CD_COPY,
    ls: LS_COPY,
    dir: LS_COPY,
    'get-childitem': LS_COPY,
    cat: CAT_COPY,
    'get-content': CAT_COPY,
    mkdir: MKDIR_COPY,
    'new-item': MKDIR_COPY,
    rm: RM_COPY,
    del: RM_COPY,
    'remove-item': RM_COPY,
    mv: MV_COPY,
    'move-item': MV_COPY,
    cp: CP_COPY,
    'copy-item': CP_COPY,
    curl: CURL_COPY,
    'invoke-webrequest': CURL_COPY,

    git: ['Fiddling with the git repo', 'Doing some git stuff', 'A little git action'],
    'git status': ['What changed so far?', 'Is the tree clean?', "What's the status?"],
    'git diff': ['What exactly changed?', 'Which bits got touched?', 'Comparing the changes'],
    'git log': ['Peeking at your commits~', 'What got committed lately?', 'What have we been up to?'],
    'git add': ['Gathering these up', 'Tucking the good stuff in', 'Staging all the changes'],
    'git commit': ['Gotta save the code', 'Commit time, noted!', 'Saving a snapshot first'],
    'git push': ["Push time? I've got it", 'Pushing it up, leave it to me', 'Telling the remote~'],
    'git pull': ['Pulling the latest', 'Grabbing the new stuff', 'Syncing up first'],
    'git fetch': ['Anything new upstream?', 'Sneaking a peek at remote', 'Fetching the latest state'],
    'git checkout': CHECKOUT_COPY,
    'git switch': CHECKOUT_COPY,
    'git branch': ['What branches do we have?', 'Tidying up the branches', 'A new branch, just in case'],
    'git merge': ['Bringing both sides together', 'Merging — no fighting!', 'Time these lines met'],
    'git rebase': ['Smoothing out history', 'Reordering things a bit', 'Tidying the commit order'],
    'git stash': ['Tucking changes away', 'Setting these aside', 'Hiding these for now'],
    'git clone': ['Bringing the whole repo home', 'Copying it all down', 'Grabbing this to look at'],
    'git reset': ['Rolling that back', 'Undoing a few steps', 'Back to how it was'],
    'git tag': ['Tagging this one', 'Sticking on a version tag', 'Marking a milestone'],
  },
};
