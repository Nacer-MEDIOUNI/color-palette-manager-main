// Show UI with full-size window
figma.showUI(__html__, {
  width: 500,
  height: 800,
  themeColors: true,
});

// Track selection changes
figma.on("selectionchange", () => {
  sendSelectionToUI();
});

function sendSelectionToUI() {
  const selection = figma.currentPage.selection;
  const selectionData = selection.map((node) => {
    const color = extractColorFromNode(node);
    return {
      name: node.name,
      id: node.id,
      color: color ? rgbToHex(color.r, color.g, color.b) : null,
    };
  });

  figma.ui.postMessage({
    type: "selection-changed",
    selection: selectionData,
  });
}

async function sendStatsToUI() {
  const variables = (await figma.variables.getLocalVariablesAsync()).filter(
    (v) => v.resolvedType === "COLOR"
  );
  const styles = await figma.getLocalPaintStylesAsync();

  figma.ui.postMessage({
    type: "stats-updated",
    variables: variables.length,
    styles: styles.length,
  });
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((x) => {
        const hex = Math.round(x * 255).toString(16);
        return hex.length === 1 ? "0" + hex : hex;
      })
      .join("")
  );
}

function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16) / 255,
        g: parseInt(result[2], 16) / 255,
        b: parseInt(result[3], 16) / 255,
      }
    : null;
}

function generateColorPalette(baseColor, colorName, modeName) {
  const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const palette = [];

  // Convert hex to HSL for better color manipulation
  const rgb = hexToRgb(baseColor);
  if (!rgb) return palette;

  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  shades.forEach((shade) => {
    let lightness, saturation;

    if (shade === 500) {
      // Base color
      lightness = hsl.l;
      saturation = hsl.s;
    } else if (shade < 500) {
      // Lighter shades
      const factor = (500 - shade) / 450; // 0 to 1
      lightness = hsl.l + (0.95 - hsl.l) * factor;
      saturation = Math.max(0.1, hsl.s * (1 - factor * 0.7));
    } else {
      // Darker shades
      const factor = (shade - 500) / 450; // 0 to 1
      lightness = hsl.l * (1 - factor * 0.9);
      saturation = Math.min(1, hsl.s * (1 + factor * 0.3));
    }

    const rgb = hslToRgb(hsl.h, saturation, lightness);
    const objectName = modeName
      ? `${modeName}/${colorName}/${colorName}-${shade}`
      : `${colorName}/${colorName}-${shade}`;

    palette.push({
      name: objectName,
      shade: shade,
      color: {
        r: rgb.r,
        g: rgb.g,
        b: rgb.b,
      },
      hex: rgbToHex(rgb.r, rgb.g, rgb.b),
    });
  });

  return palette;
}

function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h,
    s,
    l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h, s, l };
}

function hslToRgb(h, s, l) {
  let r, g, b;

  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  return { r, g, b };
}

async function createPaletteObjects(palette, baseNodeId) {
  const baseNode = await figma.getNodeByIdAsync(baseNodeId);
  if (!baseNode) return [];

  const createdNodes = [];
  const startX = baseNode.x;
  const startY = baseNode.y;
  const spacing = 60;

  palette.forEach((colorData, index) => {
    // Create a rectangle for each color
    const rect = figma.createRectangle();
    rect.name = colorData.name;
    rect.resize(50, 50);
    rect.x = startX + index * spacing;
    rect.y = startY + 80;

    // Set the fill color
    rect.fills = [
      {
        type: "SOLID",
        color: colorData.color,
      },
    ];

    // Add to the same parent as the base node
    if (baseNode.parent) {
      baseNode.parent.appendChild(rect);
    } else {
      figma.currentPage.appendChild(rect);
    }

    createdNodes.push({
      id: rect.id,
      name: rect.name,
      shade: colorData.shade,
      hex: colorData.hex,
    });
  });

  return createdNodes;
}

function resolveVariableValue(value, allVariables, targetModeId) {
  if (value && typeof value === "object" && typeof value.r === "number") {
    return value;
  }

  if (value && typeof value === "object" && value.type === "VARIABLE_ALIAS") {
    const aliasId = value.id;
    let referencedVariable = null;

    for (let i = 0; i < allVariables.length; i++) {
      if (allVariables[i].id === aliasId) {
        referencedVariable = allVariables[i];
        break;
      }
    }

    if (referencedVariable) {
      const valuesByMode = referencedVariable.valuesByMode;
      if (targetModeId && valuesByMode[targetModeId]) {
        return resolveVariableValue(
          valuesByMode[targetModeId],
          allVariables,
          targetModeId
        );
      }

      for (const modeId in valuesByMode) {
        if (valuesByMode.hasOwnProperty(modeId)) {
          return resolveVariableValue(
            valuesByMode[modeId],
            allVariables,
            modeId
          );
        }
      }
    }
  }
  return null;
}

function extractColorFromNode(node) {
  if (node.fills && node.fills.length > 0) {
    const fill = node.fills[0];
    if (fill.type === "SOLID") {
      return {
        r: fill.color.r,
        g: fill.color.g,
        b: fill.color.b,
        a: fill.opacity !== undefined ? fill.opacity : 1,
      };
    }
  }
  return null;
}

function parseVariableName(objectName) {
  const parts = objectName.split("/");
  let collection = "Colors";
  let mode = null;
  let variableName = objectName; // Keep the full name by default

  if (parts.length >= 2) {
    const firstPart = parts[0].toLowerCase();
    if (firstPart === "light" || firstPart === "dark") {
      mode = parts[0];
      collection = parts.length > 2 ? parts[1] : "Colors";
      // Keep the FULL name including Light/Dark prefix
      variableName = objectName;
    } else {
      collection = parts[0];
      // Keep the FULL name including collection prefix
      variableName = objectName;
    }
  }

  return {
    collection: collection,
    mode: mode,
    variableName: variableName,
  };
}

figma.ui.onmessage = async function (msg) {
  if (msg.type === "get-selection") {
    sendSelectionToUI();
    return;
  }

  if (msg.type === "get-stats") {
    sendStatsToUI();
    return;
  }

  if (msg.type === "generate-palette") {
    const selection = figma.currentPage.selection;

    if (selection.length === 0) {
      figma.ui.postMessage({
        type: "error",
        message:
          "Please select at least one color object to generate a palette from.",
      });
      return;
    }

    const baseColorName = msg.baseColorName;
    const modeName = msg.modeName;

    if (!baseColorName || baseColorName.trim() === "") {
      figma.ui.postMessage({
        type: "error",
        message: "Please enter a base color name.",
      });
      return;
    }

    try {
      const results = [];

      for (let i = 0; i < selection.length; i++) {
        const node = selection[i];
        const color = extractColorFromNode(node);

        if (color) {
          const baseHex = rgbToHex(color.r, color.g, color.b);
          const palette = generateColorPalette(
            baseHex,
            baseColorName,
            modeName
          );
          const createdNodes = await createPaletteObjects(palette, node.id);

          results.push({
            baseNodeName: node.name,
            baseColor: baseHex,
            createdCount: createdNodes.length,
            palette: createdNodes,
          });
        }
      }

      figma.ui.postMessage({
        type: "palette-generated",
        results: results,
      });

      const totalCreated = results.reduce(
        (sum, result) => sum + result.createdCount,
        0
      );
      figma.notify(
        `✓ Generated ${totalCreated} color objects in ${results.length} palette(s)!`
      );

      // Refresh selection to show new objects
      setTimeout(() => {
        sendSelectionToUI();
      }, 100);
    } catch (error) {
      figma.ui.postMessage({
        type: "error",
        message: "Error generating palette: " + error.message,
      });
      figma.notify("✗ Error generating palette: " + error.message, {
        error: true,
      });
    }
  }

  if (msg.type === "create-variables") {
    const selection = figma.currentPage.selection;
    const customCollectionName = msg.collectionName;

    if (selection.length === 0) {
      figma.ui.postMessage({
        type: "error",
        message:
          "Please select color objects first. Select the shapes or frames containing the colors you want to convert to variables.",
      });
      return;
    }

    if (!customCollectionName || customCollectionName.trim() === "") {
      figma.ui.postMessage({
        type: "error",
        message: "Please enter a collection name. This field is required.",
      });
      return;
    }

    try {
      const collections = {};
      let createdVariables = 0;
      let skippedVariables = 0;

      // Process each selected node
      for (let i = 0; i < selection.length; i++) {
        const node = selection[i];
        const color = extractColorFromNode(node);

        if (color) {
          const parsed = parseVariableName(node.name);
          const collectionName = customCollectionName || parsed.collection;

          // Initialize collection if it doesn't exist
          if (!collections[collectionName]) {
            collections[collectionName] = {
              modes: new Set(),
              variables: {},
            };
          }

          if (parsed.mode) {
            collections[collectionName].modes.add(parsed.mode);
          }

          // Initialize variable if it doesn't exist
          if (!collections[collectionName].variables[parsed.variableName]) {
            collections[collectionName].variables[parsed.variableName] = {};
          }

          // Set color for the appropriate mode
          const modeKey = parsed.mode || "Default";
          collections[collectionName].variables[parsed.variableName][modeKey] =
            color;
        } else {
          console.log("Could not extract color from object:", node.name);
        }
      }

      // Create collections and variables
      for (const collectionName in collections) {
        if (collections.hasOwnProperty(collectionName)) {
          const collectionData = collections[collectionName];

          // Find or create collection
          const existingCollections =
            await figma.variables.getLocalVariableCollectionsAsync();

          let collection = null;

          for (let j = 0; j < existingCollections.length; j++) {
            if (existingCollections[j].name === collectionName) {
              collection = existingCollections[j];
              break;
            }
          }

          if (!collection) {
            collection =
              figma.variables.createVariableCollection(collectionName);
          }

          // Handle modes
          const modes = Array.from(collectionData.modes);
          const modeMap = {};

          if (modes.length > 0) {
            // Check if this is a new collection with default "Mode 1"
            if (
              collection.modes.length === 1 &&
              collection.modes[0].name === "Mode 1"
            ) {
              // Rename the first mode
              collection.modes[0].name = modes[0];
              modeMap[modes[0]] = collection.modes[0].modeId;

              // Add additional modes (this is where the error might occur)
              for (let k = 1; k < modes.length; k++) {
                try {
                  const newMode = collection.addMode(modes[k]);
                  modeMap[modes[k]] = newMode.modeId;
                } catch (error) {
                  // If adding mode fails due to plan limitations, log it and continue
                  console.warn(
                    `Cannot add mode "${modes[k]}": ${error.message}`
                  );
                  figma.ui.postMessage({
                    type: "error",
                    message: `Cannot create multiple modes. Your Figma plan may limit variable collections to 1 mode only. Mode "${modes[k]}" was skipped.`,
                  });
                  break; // Stop trying to add more modes
                }
              }
            } else {
              // Collection already exists, check for existing modes
              for (let k = 0; k < modes.length; k++) {
                const modeName = modes[k];
                let existingMode = null;

                for (let m = 0; m < collection.modes.length; m++) {
                  if (collection.modes[m].name === modeName) {
                    existingMode = collection.modes[m];
                    break;
                  }
                }

                if (existingMode) {
                  modeMap[modeName] = existingMode.modeId;
                } else {
                  try {
                    const newMode = collection.addMode(modeName);
                    modeMap[modeName] = newMode.modeId;
                  } catch (error) {
                    console.warn(
                      `Cannot add mode "${modeName}": ${error.message}`
                    );
                    figma.ui.postMessage({
                      type: "error",
                      message: `Cannot create mode "${modeName}". Your Figma plan may limit variable collections to 1 mode only.`,
                    });
                  }
                }
              }
            }
          } else {
            modeMap["Default"] = collection.modes[0].modeId;
          }

          // Create variables
          for (const variableName in collectionData.variables) {
            if (collectionData.variables.hasOwnProperty(variableName)) {
              const variableData = collectionData.variables[variableName];

              // Check if variable already exists
              const existingVariables =
                await figma.variables.getLocalVariablesAsync();
              let existingVariable = null;

              for (let v = 0; v < existingVariables.length; v++) {
                if (
                  existingVariables[v].name === variableName &&
                  existingVariables[v].variableCollectionId === collection.id
                ) {
                  existingVariable = existingVariables[v];
                  break;
                }
              }

              if (!existingVariable) {
                // Create new variable
                const variable = figma.variables.createVariable(
                  variableName,
                  collection,
                  "COLOR"
                );

                // Set values for all modes
                for (const modeName in variableData) {
                  if (variableData.hasOwnProperty(modeName)) {
                    const modeId = modeMap[modeName];
                    if (modeId) {
                      variable.setValueForMode(modeId, variableData[modeName]);
                    }
                  }
                }

                createdVariables++;
              } else {
                skippedVariables++;
              }
            }
          }
        }
      }

      // Get total variables count
      const totalVariables = (
        await figma.variables.getLocalVariablesAsync()
      ).filter((v) => v.resolvedType === "COLOR").length;

      figma.ui.postMessage({
        type: "variables-created",
        createdCount: createdVariables,
        skippedCount: skippedVariables,
        totalVariables: totalVariables,
      });

      if (createdVariables > 0) {
        figma.notify(`✓ Successfully created ${createdVariables} variables!`);
      }
    } catch (error) {
      figma.ui.postMessage({
        type: "error",
        message: "Error creating variables: " + error.message,
      });
      figma.notify("✗ Error creating variables: " + error.message, {
        error: true,
      });
    }
  }

  if (msg.type === "create-styles") {
    try {
      const allVariables = await figma.variables.getLocalVariablesAsync();
      const colorVariables = allVariables.filter(
        (v) => v.resolvedType === "COLOR"
      );
      let createdCount = 0;
      let skippedCount = 0;

      if (colorVariables.length === 0) {
        figma.ui.postMessage({
          type: "error",
          message: "No color variables found. Please create variables first.",
        });
        return;
      }

      for (let i = 0; i < colorVariables.length; i++) {
        const variable = colorVariables[i];

        let collection = null;
        try {
          collection = await figma.variables.getVariableCollectionByIdAsync(
            variable.variableCollectionId
          );
        } catch (e) {
          console.log("Could not find collection for variable:", variable.name);
        }

        const collectionName =
          collection && collection.name ? collection.name : "Unknown";
        const valuesByMode = variable.valuesByMode;
        const hasMultipleModes =
          collection && collection.modes && collection.modes.length > 1;

        for (const modeId in valuesByMode) {
          if (!valuesByMode.hasOwnProperty(modeId)) continue;

          const value = valuesByMode[modeId];
          const resolvedColor = resolveVariableValue(
            value,
            allVariables,
            modeId
          );
          if (!resolvedColor) continue;

          let modeName = "Default";
          if (collection && collection.modes) {
            for (let k = 0; k < collection.modes.length; k++) {
              if (collection.modes[k].modeId === modeId) {
                modeName = collection.modes[k].name;
                break;
              }
            }
          }

          let styleName = collectionName + "/" + variable.name;
          if (hasMultipleModes) {
            styleName = styleName + " - " + modeName;
          }

          // Check if style already exists
          const existingStyles = await figma.getLocalPaintStylesAsync();
          let styleExists = false;
          for (let m = 0; m < existingStyles.length; m++) {
            if (existingStyles[m].name === styleName) {
              styleExists = true;
              break;
            }
          }

          if (styleExists) {
            skippedCount++;
            continue;
          }

          try {
            // Create new style
            const style = figma.createPaintStyle();
            style.name = styleName;

            const opacity =
              typeof resolvedColor.a === "number" ? resolvedColor.a : 1;
            style.paints = [
              {
                type: "SOLID",
                color: {
                  r: resolvedColor.r,
                  g: resolvedColor.g,
                  b: resolvedColor.b,
                },
                opacity: opacity,
              },
            ];

            createdCount++;
          } catch (styleError) {
            console.log("Error creating style:", styleError);
            continue;
          }
        }
      }

      // Get total styles count
      const totalStyles = (await figma.getLocalPaintStylesAsync()).length;

      figma.ui.postMessage({
        type: "styles-created",
        createdCount: createdCount,
        skippedCount: skippedCount,
        totalStyles: totalStyles,
      });

      if (createdCount > 0) {
        figma.notify(`✓ Successfully generated ${createdCount} styles!`);
      }
    } catch (error) {
      figma.ui.postMessage({
        type: "error",
        message: "Error creating styles: " + error.message,
      });
      figma.notify("✗ Error creating styles: " + error.message, {
        error: true,
      });
    }
  }

  if (msg.type === "cancel") {
    figma.closePlugin();
  }
};
