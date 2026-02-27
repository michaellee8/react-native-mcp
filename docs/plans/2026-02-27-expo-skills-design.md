# Expo Skills & Auto-Test Command Design

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create two Claude Code skills that teach the agent how to work with React Native/Expo apps using the appium MCP tools, and provide an automated exploratory testing command.

**Files to create:**
```
.claude/skills/
├── automate-react-native-expo-app.md   # Knowledge skill
└── auto-test-expo-app.md               # Command skill
```

---

### Task 1: Create knowledge skill `automate-react-native-expo-app.md`

**File:** `.claude/skills/automate-react-native-expo-app.md`

**Content:**

```markdown
---
name: automate-react-native-expo-app
description: Use when interacting with React Native or Expo apps via appium MCP tools. Teaches testID usage, hybrid screenshot+testID workflow, and common React Native patterns.
---

# Automating React Native / Expo Apps with Appium MCP

## How testID Works in React Native

React Native's `testID` prop is the primary way to identify elements for automation:

- **iOS:** `testID` maps to `accessibilityIdentifier`. Found via the `accessibility id` locator strategy.
- **Android:** `testID` maps to `resource-id` (without package prefix). Found via UiAutomator's `resourceId()` selector.

The `expo_*` tools handle this platform difference automatically.

## Available Tools

### Expo testID Tools (prefer these when testIDs are available)
- `expo_find_view_by_testid` — Find an element by testID. Returns UUID, text, type, bounds, visibility. Use this to inspect elements.
- `expo_tap_by_testid` — Find and tap an element by testID in one call. Use for buttons, links, tabs.
- `expo_take_screenshot_by_testid` — Screenshot a specific element by testID. Use to capture individual components.
- `expo_open_preview_link` — Open an Expo EAS Update preview deep link on the device.

### General Appium Tools (use as fallback or for coordinate-based interaction)
- `appium_screenshot` — Full-screen screenshot. **Always take after navigation to confirm state.**
- `appium_find` — Find elements by various strategies (xpath, class name, etc.).
- `appium_click` — Click an element by UUID.
- `appium_get_page_source` — Get the full UI tree XML. **Use to discover available testIDs on screen.**
- `appium_scroll`, `appium_swipe` — Navigate scrollable content.
- `appium_set_value` — Type text into input fields.
- `appium_get_text` — Read text from an element.
- `appium_deep_link` — Open a deep link URL.

## Hybrid Workflow

1. **Screenshot first:** Take `appium_screenshot` to visually understand the current screen.
2. **Discover testIDs:** Use `appium_get_page_source` to find elements with testID/resource-id attributes.
3. **Interact via testID when available:** Use `expo_tap_by_testid`, `expo_find_view_by_testid`.
4. **Fall back to coordinates:** When testIDs aren't present, use `appium_find` with xpath/class strategies, or tap by coordinates derived from screenshot analysis.
5. **Verify after every action:** Take a screenshot after each interaction to confirm the expected result.

## Common React Native UI Patterns

- **Navigation (React Navigation):** Tab bars, stack navigators, drawer menus. Tab items often have testIDs. After tapping a tab, wait and screenshot to confirm screen change.
- **ScrollView / FlatList:** Use `appium_scroll` to reveal off-screen content. FlatList items may not all be rendered — scroll to load more.
- **Modal / Bottom Sheet:** Overlays that appear on top. Look for backdrop elements or close buttons. May need to tap outside to dismiss.
- **TextInput:** Use `expo_tap_by_testid` to focus, then `appium_set_value` to type. Check for keyboard visibility.
- **Pressable / TouchableOpacity:** Standard tap targets. May have opacity feedback — screenshot immediately after tap may show pressed state.
- **Alert:** Native alerts require `appium_handle_alert` to accept/dismiss.

## Tips

- Always call `appium_screenshot` after any navigation or state-changing action.
- Use `appium_get_page_source` liberally to discover element structure and available testIDs.
- When an element is not tappable, it might be covered by another element — check the page source for overlapping views.
- React Native renders differently on iOS vs Android — the same component may have different class names in the native tree.
- Expo Go apps may show a splash/loading screen initially — wait for it to finish before interacting.
```

**Step 1:** Create `.claude/skills/` directory if it doesn't exist.
**Step 2:** Write the skill file.
**Step 3:** Commit.

```
feat(skills): add automate-react-native-expo-app knowledge skill
```

---

### Task 2: Create command skill `auto-test-expo-app.md`

**File:** `.claude/skills/auto-test-expo-app.md`

**Content:**

```markdown
---
name: auto-test-expo-app
description: Automated exploratory testing of Expo apps. Opens an Expo preview link and systematically tests the app for visual/UX bugs. Usage: /auto-test-expo-app <preview-link>
---

# Auto-Test Expo App

Automated exploratory testing for Expo/React Native apps via appium MCP tools.

**Prerequisite:** An active appium session must exist (use `appium_create_session` first if needed). The `automate-react-native-expo-app` skill contains tool reference and interaction patterns — follow it for all interactions.

## Arguments

- `<preview-link>` (required): The Expo EAS Update preview deep link URL (e.g., `exp+myapp://expo-development-client/?url=https://u.expo.dev/...`)
- Additional text after the link is treated as context about expected app behavior. If provided, also check functional correctness.

## Workflow

### Phase 1: Setup

1. Call `expo_open_preview_link` with the provided link.
2. Wait 5 seconds for the app to load.
3. Take `appium_screenshot` to confirm the app loaded successfully.
4. If you see a loading screen or splash, wait and retry the screenshot.
5. Take `appium_get_page_source` to understand the initial element tree and discover available testIDs.

### Phase 2: Exploration (5 rounds)

For each round:

1. **Plan:** Based on the current screenshot and page source, decide what to test next. Prioritize untested areas. Examples of test plans:
   - "Test the bottom tab navigation — tap each tab and verify the screen changes"
   - "Test the form — fill in fields, submit, check validation"
   - "Test scrolling — scroll down the list, check for rendering issues"
   - "Test the back button and navigation stack"
   - "Test edge cases — empty states, long text, rapid taps"

2. **Execute:** Carry out the plan step by step:
   - Take a screenshot before each interaction.
   - Use `expo_tap_by_testid` for elements with testIDs, `appium_click` with coordinates for others.
   - Use `appium_set_value` for text inputs.
   - Use `appium_scroll` / `appium_swipe` for scrollable content.
   - Take a screenshot after each interaction to verify the result.

3. **Observe & Record:** After each step, look for these issues:
   - **Layout bugs:** Overlapping elements, cut-off text, elements outside screen bounds, incorrect alignment.
   - **Interaction bugs:** Buttons that don't respond, taps that navigate to wrong screens, inputs that don't accept text.
   - **Visual bugs:** Missing images, wrong colors/contrast, inconsistent spacing, broken animations (frozen states).
   - **Navigation bugs:** Dead ends (no way back), broken links, unexpected screen transitions.
   - **Content bugs:** Placeholder text still visible, missing content, garbled text, wrong data.
   - **Responsiveness:** Slow loading without indicators, blank screens during transitions.

4. **Log issues:** For each bug found, record:
   - Short title
   - Severity: critical (app crash/unusable), medium (broken feature), low (cosmetic)
   - What you did (reproduction steps)
   - What you expected
   - What actually happened
   - Screenshot reference

### Phase 3: Report

After completing all 5 rounds (or fewer if the app is very simple):

1. **Present to the user** a structured summary:

```
## Auto-Test Report: [App Name / Link]

### Summary
- Screens tested: N
- Flows tested: [list]
- Issues found: N (X critical, Y medium, Z low)

### Issues

#### [Issue 1 Title] — [Severity]
- **Steps:** 1. ... 2. ... 3. ...
- **Expected:** ...
- **Actual:** ...
- **Screenshot:** [reference]

...

### Areas Not Tested
- [Areas that were unreachable or need manual testing]

### Notes
- [Any observations about app quality, performance, etc.]
```

2. **Write the report to a file** at `auto-test-report-YYYY-MM-DD-HHMMSS.md` in the current working directory so it can be easily copied and shared.

3. Tell the user the file path of the saved report.

## Default Behavior vs. Functional Testing

- **Default (no extra context):** Focus on visual/UX issues — things observable by looking at and interacting with the app.
- **With context (user describes expected behavior):** Also verify functional correctness — check that features work as described, data displays correctly, business logic is correct.

## Important Notes

- Do NOT attempt to fix code. Only observe and report.
- If the app crashes, record it as a critical bug and attempt to reopen using the preview link.
- If a screen requires authentication, note it as an untested area unless credentials are provided.
- Keep each exploration round focused — test one flow or area per round for clear reporting.
```

**Step 1:** Write the skill file.
**Step 2:** Commit.

```
feat(skills): add auto-test-expo-app command skill
```

---

### Task 3: Verify skills are discoverable

**Step 1:** Check that `.claude/skills/` is not gitignored.
**Step 2:** Verify both skill files parse correctly (valid frontmatter YAML).
**Step 3:** Test that `/auto-test-expo-app` appears in Claude Code's skill list.

---

### Task 4: Final commit and summary

**Step 1:** Ensure all files are committed.
**Step 2:** Run `git log --oneline` to verify commit history.
