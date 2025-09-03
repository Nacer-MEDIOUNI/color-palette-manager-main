# Color Palette Manager

A simple Figma plugin with two independent functions for managing your color design system.

## 🎯 What it does

**Two independent functions:**
1. **Create Variables** - Converts selected color objects into organized variable collections
2. **Generate Styles** - Transforms ALL existing variables into reusable color styles

## 🚀 How to use

### Function 1: Create Variables from Color Objects

**Step 1: Name your color objects correctly**

The plugin uses your object names to organize everything:

**For Light/Dark mode colors:**
```
Light/primary/primary-500  →  Collection: "primary", Mode: "Light", Variable: "primary-500"
Dark/primary/primary-500   →  Collection: "primary", Mode: "Dark", Variable: "primary-500"
Light/success/success-100  →  Collection: "success", Mode: "Light", Variable: "success-100"
Dark/success/success-100   →  Collection: "success", Mode: "Dark", Variable: "success-100"
```

**For simple colors:**
```
primary-500     →  Collection: "Colors" (or custom), Variable: "primary-500"
success-100     →  Collection: "Colors" (or custom), Variable: "success-100"
brand/logo-blue →  Collection: "brand", Variable: "logo-blue"
```

**Step 2: Create the variables**

1. Select your color objects in Figma
2. (Optional) Enter a custom collection name, or leave blank to auto-detect
3. Click "🚀 Create Variables"

**Result:** Organized variable collections with proper modes

### Function 2: Generate Styles from Variables

**This function works independently** - you can use it anytime you have variables in your file, regardless of how they were created.

1. Click "✨ Generate All Styles"

**Result:** Color styles created from ALL variables in your file with names like:
- `primary/primary-500 - Light`
- `primary/primary-500 - Dark`
- `success/success-100 - Light`
- `success/success-100 - Dark`

## ✨ Features

- **Two independent functions** - Use either one separately or both together
- **Smart naming detection** - Automatically creates collections and modes from object names
- **Works with existing variables** - Style generation works with any variables, not just ones created by this plugin
- **Duplicate prevention** - Won't create variables or styles that already exist
- **Multi-mode support** - Handles Light/Dark themes perfectly
- **Semantic token support** - Works with variables that reference other variables
- **Simple interface** - Clear, focused functionality
- **Real-time feedback** - Shows exactly what was created vs skipped

## 📋 Installation

1. Copy the three files (`manifest.json`, `code.js`, `ui.html`) into a folder
2. In Figma: Plugins → Development → Import plugin from manifest
3. Select the `manifest.json` file

## 🎨 Use Cases

**Create Variables Function:**
- Converting color palettes to variables
- Organizing existing colors into collections
- Setting up Light/Dark mode variables

**Generate Styles Function:**
- Creating styles from variables (any variables in your file)
- Converting semantic tokens to styles
- Building style libraries for design systems
- Works great after importing variables from other files

## 💡 Pro Tips

1. **Independent usage** - You can use the style generator without creating variables first
2. **Existing variables** - Style generator works with variables created elsewhere
3. **Consistent naming** - Use the same structure for all your color objects when creating variables
4. **Test first** - Try with a few colors to verify naming structure
5. **Mode support** - Start object names with "Light/" or "Dark/" for automatic mode creation

## 🚫 What it won't do

- Rename your existing objects (you control the names)
- Create complex mode logic (keeps it simple)
- Modify existing variables or styles (only creates new ones)
- Require you to use both functions together

---

**Two simple, focused tools.** Use them independently or together to build your perfect color system! 🎨