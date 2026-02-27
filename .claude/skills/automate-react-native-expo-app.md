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
