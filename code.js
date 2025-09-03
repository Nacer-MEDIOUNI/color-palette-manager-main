figma.showUI(__html__, { width: 350, height: 400 });

function resolveVariableValue(value, allVariables, targetModeId) {
  if (value && typeof value === "object" && typeof value.r === "number") {
    return value;
  }

  if (value && typeof value === "object" && value.type === "VARIABLE_ALIAS") {
    var aliasId = value.id;
    var referencedVariable = null;

    for (var i = 0; i < allVariables.length; i++) {
      if (allVariables[i].id === aliasId) {
        referencedVariable = allVariables[i];
        break;
      }
    }

    if (referencedVariable) {
      var valuesByMode = referencedVariable.valuesByMode;
      if (targetModeId && valuesByMode[targetModeId]) {
        return resolveVariableValue(
          valuesByMode[targetModeId],
          allVariables,
          targetModeId
        );
      }

      for (var modeId in valuesByMode) {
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
    var fill = node.fills[0];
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
  var parts = objectName.split("/");
  var collection = "Colors";
  var mode = null;
  var variableName = objectName;

  if (parts.length >= 2) {
    var firstPart = parts[0].toLowerCase();
    if (firstPart === "light" || firstPart === "dark") {
      mode = parts[0];
      collection = parts.length > 2 ? parts[1] : "Colors";
      variableName = parts.slice(1).join("/");
    } else {
      collection = parts[0];
      variableName = parts.slice(1).join("/");
    }
  }

  return {
    collection: collection,
    mode: mode,
    variableName: variableName,
  };
}

figma.ui.onmessage = function (msg) {
  if (msg.type === "create-variables") {
    var selection = figma.currentPage.selection;
    var customCollectionName = msg.collectionName;

    if (selection.length === 0) {
      figma.ui.postMessage({
        type: "error",
        message: "Please select color objects first",
      });
      return;
    }

    try {
      var collections = {};
      var createdVariables = 0;
      var skippedVariables = 0;

      for (var i = 0; i < selection.length; i++) {
        var node = selection[i];
        var color = extractColorFromNode(node);

        if (color) {
          var parsed = parseVariableName(node.name);
          var collectionName = customCollectionName || parsed.collection;

          if (!collections[collectionName]) {
            collections[collectionName] = {
              modes: new Set(),
              variables: {},
            };
          }

          if (parsed.mode) {
            collections[collectionName].modes.add(parsed.mode);
          }

          if (!collections[collectionName].variables[parsed.variableName]) {
            collections[collectionName].variables[parsed.variableName] = {};
          }

          var modeKey = parsed.mode || "Default";
          collections[collectionName].variables[parsed.variableName][modeKey] =
            color;
        }
      }

      for (var collectionName in collections) {
        if (collections.hasOwnProperty(collectionName)) {
          var collectionData = collections[collectionName];

          var existingCollections =
            figma.variables.getLocalVariableCollections();
          var collection = null;

          for (var j = 0; j < existingCollections.length; j++) {
            if (existingCollections[j].name === collectionName) {
              collection = existingCollections[j];
              break;
            }
          }

          if (!collection) {
            collection =
              figma.variables.createVariableCollection(collectionName);
          }

          var modes = Array.from(collectionData.modes);
          var modeMap = {};

          if (modes.length > 0) {
            if (
              collection.modes.length === 1 &&
              collection.modes[0].name === "Mode 1"
            ) {
              collection.modes[0].name = modes[0];
              modeMap[modes[0]] = collection.modes[0].modeId;

              for (var k = 1; k < modes.length; k++) {
                var newMode = collection.addMode(modes[k]);
                modeMap[modes[k]] = newMode.modeId;
              }
            } else {
              for (var k = 0; k < modes.length; k++) {
                var modeName = modes[k];
                var existingMode = null;

                for (var m = 0; m < collection.modes.length; m++) {
                  if (collection.modes[m].name === modeName) {
                    existingMode = collection.modes[m];
                    break;
                  }
                }

                if (existingMode) {
                  modeMap[modeName] = existingMode.modeId;
                } else {
                  var newMode = collection.addMode(modeName);
                  modeMap[modeName] = newMode.modeId;
                }
              }
            }
          } else {
            modeMap["Default"] = collection.modes[0].modeId;
          }

          for (var variableName in collectionData.variables) {
            if (collectionData.variables.hasOwnProperty(variableName)) {
              var variableData = collectionData.variables[variableName];

              var existingVariables = figma.variables.getLocalVariables();
              var existingVariable = null;

              for (var v = 0; v < existingVariables.length; v++) {
                if (
                  existingVariables[v].name === variableName &&
                  existingVariables[v].variableCollectionId === collection.id
                ) {
                  existingVariable = existingVariables[v];
                  break;
                }
              }

              if (!existingVariable) {
                var variable = figma.variables.createVariable(
                  variableName,
                  collection,
                  "COLOR"
                );

                for (var modeName in variableData) {
                  if (variableData.hasOwnProperty(modeName)) {
                    var modeId = modeMap[modeName];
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

      figma.ui.postMessage({
        type: "variables-created",
        createdCount: createdVariables,
        skippedCount: skippedVariables,
      });
    } catch (error) {
      figma.ui.postMessage({
        type: "error",
        message: "Error: " + error.message,
      });
    }
  }

  if (msg.type === "create-styles") {
    try {
      var allVariables = figma.variables.getLocalVariables();
      var createdCount = 0;
      var skippedCount = 0;

      for (var i = 0; i < allVariables.length; i++) {
        var variable = allVariables[i];
        if (variable.resolvedType !== "COLOR") continue;

        var collection = null;
        try {
          collection = figma.variables.getVariableCollectionById(
            variable.variableCollectionId
          );
        } catch (e) {}

        var collectionName =
          collection && collection.name ? collection.name : "Unknown";
        var valuesByMode = variable.valuesByMode;
        var hasMultipleModes =
          collection && collection.modes && collection.modes.length > 1;

        for (var modeId in valuesByMode) {
          if (!valuesByMode.hasOwnProperty(modeId)) continue;

          var value = valuesByMode[modeId];
          var resolvedColor = resolveVariableValue(value, allVariables, modeId);
          if (!resolvedColor) continue;

          var modeName = "Default";
          if (collection && collection.modes) {
            for (var k = 0; k < collection.modes.length; k++) {
              if (collection.modes[k].modeId === modeId) {
                modeName = collection.modes[k].name;
                break;
              }
            }
          }

          var styleName = collectionName + "/" + variable.name;
          if (hasMultipleModes) {
            styleName = styleName + " - " + modeName;
          }

          var existingStyles = figma.getLocalPaintStyles();
          var styleExists = false;
          for (var m = 0; m < existingStyles.length; m++) {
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
            var style = figma.createPaintStyle();
            style.name = styleName;

            var opacity =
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
            continue;
          }
        }
      }

      figma.ui.postMessage({
        type: "styles-created",
        createdCount: createdCount,
        skippedCount: skippedCount,
      });
    } catch (error) {
      figma.ui.postMessage({
        type: "error",
        message: "Error: " + error.message,
      });
    }
  }

  if (msg.type === "cancel") {
    figma.closePlugin();
  }
};
