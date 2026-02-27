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
