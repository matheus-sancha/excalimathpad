import { engineEn, listCountEn } from './engine.en.ts'
import { fileSize, groupedNumber, listOf, megabytes } from './grouped.ts'

/**
 * The English text table (docs/spec-v1.md section 14, 0.6.0: two text tables,
 * one shape): the app's own words, by key. `ptBR.ts` is typed against this
 * one's shape (`Words`), so a key missing from it or added to it alone fails
 * `tsc -b`. A message with arguments is a function of them, in each table, so
 * the plural, the article and the order of words belong to the language.
 *
 * Read a word through the reader (`words.ts`): `useWords()` in a component,
 * `words()` where it is worded outside React. Never copy one into a module
 * constant built at import, or a choice in ☰ → Language never reaches it.
 *
 * Groups follow where the words show. Each later issue adds its own group.
 */
export const en = {
  /** ☰'s own items (section 8, App chrome). */
  menu: {
    open: 'Open…',
    save: 'Save',
    saveAs: 'Save as…',
    /** In Print…'s place from 0.14.0 (section 11a, The chooser). */
    export: 'Export…',
    mathGuide: 'Math guide',
    /** ☰ → Language's row (section 13, Rename and Language). */
    language: 'Language',
    /** The build stamp's tooltip, the menu's last line (section 12, Hosted build). */
    buildStamp: 'This build',
  },
  /** More tools' Math heading and its two items (section 8, App chrome). */
  tools: {
    heading: 'Math',
    addMath: 'Add math',
    addMathTitle: 'Add math — M',
    mathSettings: 'Math settings',
    mathSettingsTitle: 'Math settings: variables, problems and settings',
    /** The third item, where the assistant is on (section 13, Math assistant, 0.7.0). */
    assistant: 'Math assistant',
    /** The palette button's name, and its tooltip each way (section 8, Style panel buttons, 0.16.0). */
    stylePanel: 'Style panel',
    stylePanelShow: 'Show the style panel',
    stylePanelHide: 'Hide the style panel',
    /** The badge's accessible name: the sheet's error count. */
    errors: (count: number) => (count === 1 ? '1 error' : `${count} errors`),
  },
  /** What the canvas says about what comes in and a link (section 7, What a sheet keeps; section 8, Links on the sheet). */
  canvas: {
    pictureLeftOut: 'A picture was left out, as it was only an address on the web. Copy the picture itself, then paste it.',
    partLeftOut: 'Part of it was left out: a sheet keeps only drawings, math and the pictures it contains.',
    linkNotOpened: "This link wasn't opened. A sheet opens links that start with http:// or https://.",
  },
  /** The welcome screen of an empty untitled sheet (section 8, App chrome). */
  welcome: {
    hint: 'Press M, or choose Add math under More tools, then click the sheet to place math',
    /** After a touch press (section 13, In a vault). */
    hintTouch: 'Tap More tools, then Add math, then tap the sheet',
    open: 'Open…',
    /** The three hints with a hand-drawn arrow (0.16.0): at ☰, on the web and in a vault. */
    menuHint: 'Open, save, export, language, …',
    menuHintVault: 'Export, preferences, language, …',
    /** Under the toolbar, and after a touch press. */
    toolbarHint: 'Pick a tool & draw, or press M for math!',
    toolbarHintTouch: 'Pick a tool & start drawing!',
    /** Over the ? button. */
    helpHint: 'Shortcuts & help',
  },
  /** The canvas hint for one selected math element (section 13, App), set in CSS `content`. */
  hint: {
    selected: 'Double-click a line or press Enter to edit',
    /** After a touch press (section 4, Touch). */
    selectedTouch: 'Double-tap a line, or tap Edit in Math settings',
  },
  /** The web's sheet file in the browser's chrome (section 8, App chrome; section 7). */
  file: {
    /** An unsaved sheet's name: the window title, and beside ☰. */
    untitled: 'Untitled',
    /** The save picker's file type. */
    pickerType: 'Excalimathpad sheet',
  },
  /** The browser's own Print, on the web (section 13, App), set in CSS `content`. */
  print: {
    browserLine: "Use Export… from the app's menu",
  },
  /** The engine's messages, by code (section 13; ADR 0007): read through `wordMessage` (`engine.ts`). */
  engine: engineEn,
  /** The Math guide's dialog (section 8, Math guide): its ✕. The guide's own words are its file. */
  guide: {
    close: 'Close',
    closeTitle: 'Close (Esc)',
  },
  /**
   * The words the overlay writes around a result (section 8, Language; #292): a list's count, typeset
   * before its first and last values, and a solve's details on hover (section 4, Solve details).
   */
  results: {
    listCount: listCountEn,
    details: {
      scan: (range: string) => `Scan + Brent, roots found in ${range}`,
      points: (n: number) => `${n} points`,
      root: (index: number, value: string, touching: boolean, residual: string) =>
        `Root ${index}: ${value}${touching ? ' (touching)' : ''}, residual ${residual}`,
      rejected: (n: number) => `${n} ${n === 1 ? 'crossing' : 'crossings'} rejected as poles or jumps`,
      iterations: (method: string, n: number) => `${method}, ${n} ${n === 1 ? 'iteration' : 'iterations'}`,
      residual: (residual: string) => `Residual: ${residual}`,
      bracket: (bracket: string) => `Bracket: ${bracket}`,
    },
  },
  /**
   * The Sheet panel (section 8, Sheet panel; section 13, Panel, and Rename and
   * Language's form; 0.6.0, #293): its frame and the bottom sheet, every tab's
   * words, and the rename form under a Variables row.
   */
  panel: {
    /** Each tab's name: its tooltip, its accessible name, its heading, and the bottom sheet's active pill. */
    tabs: {
      format: 'Format',
      symbols: 'Symbols',
      variables: 'Variables',
      problems: 'Problems',
      constants: 'Constants',
      formulas: 'Formulas',
      settings: 'Settings',
      assistant: 'Math assistant',
    },
    /** The panel's top while View mode is on (section 8, Preferences; section 13). */
    viewMode: "View mode is on: the sheet can't be changed.",
    /** The bottom sheet's region and its tab row (section 8, On a phone). */
    region: 'Math settings',
    tabList: 'Math settings tabs',
    close: 'Close',
    /** The quick keys' row (section 4, Touch), and each key's name. */
    quickKeys: 'Quick keys',
    keys: {
      underscore: 'Underscore',
      power: 'To the power',
      equals: 'Equals',
      open: 'Open bracket',
      close: 'Close bracket',
      times: 'Times',
      divide: 'Divide',
      comma: 'Comma',
      range: 'Range',
      quotes: 'Quotes',
    },
    /** An element with no title, named by its place in reading order. */
    element: (n: number) => `Element ${n}`,
    /** A line, named as Variables, Problems and the rename form name it: "Pipe flow, line 3". */
    line: (element: string, n: number) => `${element}, line ${n}`,
    /** Symbols and Constants, with nothing to insert into (section 13, Panel). */
    openALine: 'Open a line to insert',
    variables: {
      filter: 'Filter names',
      noMatch: 'No name matches.',
      none: 'No variables yet.',
      function: 'function',
      solveFunction: 'solve function',
      error: 'error',
      /** A symbol's row (section 9a, Everywhere else). */
      symbol: 'symbol',
    },
    problems: {
      none: 'No problems.',
      error: 'error',
      warning: 'warning',
    },
    constants: {
      filter: 'Filter constants',
      noMatch: 'No constant matches.',
      /** The names a line reads a constant by (section 5, Constants). */
      names: (short: string, name: string) => `${short} or ${name}`,
      insert: (name: string) => `Insert ${name}`,
    },
    /**
     * The Formulas tab (section 8a, The Formulas tab; section 13, Formula
     * library). An opened built-in row labels its input names and its source.
     */
    formulas: {
      filter: 'Filter formulas',
      inputs: 'Inputs',
      source: 'Source',
      place: 'Place on sheet',
      noMatch: 'No formula matches.',
      /**
       * What a row matched through, under its description, when not its name or description in
       * the language shown (section 8a, Search): a keyword, a symbol, or the other language.
       */
      throughKeyword: (keyword: string) => `keyword: ${keyword}`,
      throughSymbol: (name: string) => `symbol: ${name}`,
      throughOther: (text: string) => `Português: ${text}`,
      /** My formulas, the user's own entries, and the pinned footer (section 8a, My formulas). */
      mine: 'My formulas',
      lines: (count: number) => (count === 1 ? '1 line' : `${count} lines`),
      mineEmpty: 'Select a titled math element and press Save to my formulas',
      save: 'Save to my formulas',
      /** Under Save while it is dimmed: one untitled element, its group holding an image, or anything else. */
      saveUntitled: 'Give it a title first',
      saveSelect: 'Select one titled math element to save it',
      saveImage: "Images can't be saved; remove it from the group first",
      /** An opened own row's count of the drawings grouped with it. */
      drawings: (count: number) => (count === 1 ? 'With 1 drawing' : `With ${count} drawings`),
      /** Save as sheet… (section 8a, My formulas): the button, its reason while dimmed, the file's name, a save that fails. */
      saveSheet: 'Save as sheet…',
      saveSheetEmpty: 'My formulas is empty',
      sheetName: 'My formulas',
      saveSheetFailed: (reason: string) => `Couldn't save My formulas as a sheet: ${reason}`,
      /** Add this sheet's formulas (section 8a, My formulas, #390). */
      addSheet: "Add this sheet's formulas",
      addSheetNone: 'This sheet has no titled math element',
      importTaken: (count: number) =>
        count === 1 ? '1 of these formulas has a name already in My formulas.' : `${count} of these formulas have names already in My formulas.`,
      skip: 'Skip',
      added: (count: number) => (count === 1 ? 'Added 1 formula.' : `Added ${count} formulas.`),
      skippedImage: (names: readonly string[]) =>
        names.length === 1
          ? `Skipped ${names[0]}: its group holds an image.`
          : `Skipped ${names.slice(0, -1).join(', ')} and ${names.at(-1)}: their groups hold an image.`,
      importFailed: (reason: string) => `Couldn't add this sheet's formulas: ${reason}`,
      /** A name already in My formulas, asked once, with Replace and Keep both. */
      taken: (title: string) => `${title} is already in My formulas.`,
      replace: 'Replace',
      keepBoth: 'Keep both',
      saveFailed: (title: string, reason: string) => `Couldn't save ${title} to My formulas: ${reason}`,
      /** Where the library is kept, under Save. */
      keptWeb: 'Kept in this browser',
      keptVault: "Kept in this vault's plugin settings",
      /** An own row's ✎ and 🗑 (their names and tooltips), and the rename field's name. */
      renameEntry: (title: string) => `Rename ${title}`,
      removeEntry: (title: string) => `Remove ${title}`,
      renameField: (title: string) => `New name for ${title}`,
      /** Under the rename field: an empty name (a taken one is `taken`). */
      renameEmpty: 'Give it a name',
      /** The toast after a remove, with its Undo. */
      removed: (title: string) => `Removed ${title}.`,
      undo: 'Undo',
      changeFailed: (title: string, reason: string) => `Couldn't change ${title} in My formulas: ${reason}`,
    },
    symbols: {
      filter: 'Filter symbols',
      noMatch: 'No symbol matches.',
    },
    /** The Format tab (section 4, Format tab; section 13, Panel). */
    format: {
      nothingOpen: 'Open a line or a title to format it: double-click it, or select its element and press Enter.',
      nothingOpenTouch: 'Double-tap a line, or tap Edit',
      noFormat: 'This line takes no format.',
      /** Under a plot line's sample, which never draws the chart (M4e). */
      chartOnSheet: 'Its chart is drawn on the sheet.',
      edit: 'Edit',
      editKey: 'Edit (Enter)',
      done: 'Done',
      doneKey: 'Done (Esc)',
      up: 'Up (↑)',
      down: 'Down (↓)',
      sample: 'Sample',
      moveEdit: 'Move the edit',
      /** The link beside the sample that moves the edit: its arrow stays with its last word. */
      links: { editTitle: 'Edit title ↑', addTitle: 'Add title ↑', firstLine: 'First line ↓' },
      /** The caption over the sample, shown in capitals: what is open, and where. */
      captions: {
        title: (element: string) => `Title — ${element}`,
        math: (line: string) => `Math line — ${line}`,
        comment: (line: string) => `Comment line — ${line}`,
        blank: (line: string) => `Line — ${line}`,
      },
      /** A true rule over a pressed property; the condition is kept whole when the note wraps. */
      ruleSets: (property: 'bold' | 'underline' | 'text' | 'highlight', condition: string) =>
        `A rule sets ${{ bold: 'bold', underline: 'underline', text: 'the text colour', highlight: 'the highlight' }[property]} while ${condition}.`,
      rows: { style: 'Style', size: 'Size', align: 'Align', text: 'Text', highlight: 'Highlight' },
      bold: 'Bold (Ctrl+B)',
      italic: 'Italic (Ctrl+I)',
      underline: 'Underline (Ctrl+U)',
      size: (size: string) => `Size ${size}`,
      alignLeft: 'Align left',
      alignCentre: 'Centre',
      alignRight: 'Align right',
      /** The six text colours, the five highlights (section 4, Colours and rules), and their buttons. */
      colors: {
        black: 'black',
        blue: 'blue',
        red: 'red',
        green: 'green',
        orange: 'orange',
        gray: 'gray',
        yellow: 'yellow',
      },
      textColor: (color: string) => `Text ${color}`,
      highlightColor: (color: string) => `Highlight ${color}`,
      noTextColor: 'No text colour',
      noHighlight: 'No highlight',
    },
    /** The Rules list (section 4, Rules list). */
    rules: {
      title: 'Rules',
      hint: 'first true wins, top to bottom',
      rule: (n: number, text: string) => `Rule ${n}: ${text}`,
      chip: (n: number) => `Format of rule ${n}`,
      formatGroup: (n: number) => `Rule ${n} format`,
      condition: (n: number) => `Condition of rule ${n}`,
      up: (n: number) => `Move rule ${n} up`,
      down: (n: number) => `Move rule ${n} down`,
      remove: (n: number) => `Remove rule ${n}`,
      add: '+ Add rule',
      /** A rule with an empty condition (section 13, Panel). */
      noCondition: 'a rule needs a condition',
      suggestions: 'Suggestions',
      /** Its live state beside its condition. */
      true: 'true',
      false: 'false',
      overridden: 'true, overridden',
      count: (count: number, of: number, unit: 'points' | 'rows') =>
        `${count} of ${of} ${{ points: of === 1 ? 'point' : 'points', rows: of === 1 ? 'row' : 'rows' }[unit]}`,
    },
    /** The Settings tab (section 8; section 5, Unit systems; section 11's Page). */
    settings: {
      unitSystem: 'Unit system',
      systems: { 'si-prefixed': 'SI with prefixes', 'si-base': 'SI base units', uscs: 'USCS' },
      custom: 'Custom',
      startsFrom: 'Starts from',
      customUnits: 'Custom units',
      digits: 'Digits',
      resultColor: 'Result colour',
      page: 'Page',
      paperSize: 'Paper size',
      orientation: 'Orientation',
      sizes: { A4: 'A4', Letter: 'Letter' },
      portrait: 'Portrait',
      landscape: 'Landscape',
    },
    /** The rename form on a Variables row (section 13, Rename and Language). */
    rename: {
      /** A Variables row's ✎: its name and its tooltip. */
      start: (name: string) => `Rename ${name}`,
      /** The heading over the field, the old name kept whole: its words before and after the name. */
      heading: { before: 'Rename', after: 'to' },
      /** The field's name. */
      field: (name: string) => `Rename ${name} to`,
      lines: (count: number) => (count === 1 ? 'Changes 1 line:' : `Changes ${count} lines:`),
      results: (count: number) => (count === 1 ? 'This changes 1 result:' : `This changes ${count} results:`),
      /**
       * Under the count, for a symbol (section 9a): a later assignment renamed with it, the line
       * kept whole as code between the words, then where it is: "Also renames `F = 10 kN` (Beam, line 5)."
       */
      also: { before: 'Also renames', after: (where: string) => `(${where}).` },
      rename: 'Rename',
      cancel: 'Cancel',
    },
  },
  /**
   * The kinds (section 5, Unit systems): each one's name, as the Settings tab
   * and the suggestions show it, and the kind with its article, for a sentence.
   */
  kinds: {
    name: {
      length: 'Length',
      area: 'Area',
      volume: 'Volume',
      volumeFlow: 'Volume flow',
      massFlow: 'Mass flow',
      velocity: 'Velocity',
      acceleration: 'Acceleration',
      force: 'Force',
      pressure: 'Pressure',
      energy: 'Energy, torque',
      power: 'Power',
      density: 'Density',
      dynamicViscosity: 'Dynamic viscosity',
      kinematicViscosity: 'Kinematic viscosity',
      frequency: 'Frequency',
      mass: 'Mass',
      time: 'Time',
      temperature: 'Temperature',
    },
    a: {
      length: 'a length',
      area: 'an area',
      volume: 'a volume',
      volumeFlow: 'a volume flow',
      massFlow: 'a mass flow',
      velocity: 'a velocity',
      acceleration: 'an acceleration',
      force: 'a force',
      pressure: 'a pressure',
      energy: 'an energy',
      power: 'a power',
      density: 'a density',
      dynamicViscosity: 'a dynamic viscosity',
      kinematicViscosity: 'a kinematic viscosity',
      frequency: 'a frequency',
      mass: 'a mass',
      time: 'a time',
      temperature: 'a temperature',
    },
  },
  /** The built-in constants (section 5, Constants): each group's name, and what each constant is, by math.js's name. */
  constants: {
    groups: {
      mathematical: 'Mathematical',
      universal: 'Universal',
      adopted: 'Adopted values',
      physicoChemical: 'Physico-chemical',
      electromagnetic: 'Electromagnetic',
      atomic: 'Atomic and nuclear',
      planck: 'Planck units',
    },
    description: {
      pi: 'Circle circumference over diameter',
      tau: '2π',
      e: "Euler's number",
      phi: 'Golden ratio',
      i: 'Imaginary unit',
      Infinity: 'Infinity',
      SQRT2: 'Square root of 2',
      SQRT1_2: 'Square root of ½',
      LN2: 'Natural logarithm of 2',
      LN10: 'Natural logarithm of 10',
      LOG2E: 'Base-2 logarithm of e',
      LOG10E: 'Base-10 logarithm of e',
      speedOfLight: 'Speed of light in vacuum',
      gravitationConstant: 'Newtonian constant of gravitation',
      planckConstant: 'Planck constant',
      reducedPlanckConstant: 'Reduced Planck constant',
      gravity: 'Standard acceleration of gravity',
      molarMass: 'Molar mass constant',
      molarMassC12: 'Molar mass of carbon-12',
      gasConstant: 'Molar gas constant',
      boltzmann: 'Boltzmann constant',
      avogadro: 'Avogadro constant',
      stefanBoltzmann: 'Stefan–Boltzmann constant',
      atomicMass: 'Atomic mass constant',
      faraday: 'Faraday constant',
      molarVolume: 'Molar volume of an ideal gas (273.15 K, 101.325 kPa)',
      loschmidt: 'Loschmidt constant (273.15 K, 101.325 kPa)',
      molarPlanckConstant: 'Molar Planck constant',
      firstRadiation: 'First radiation constant',
      secondRadiation: 'Second radiation constant',
      wienDisplacement: 'Wien displacement law constant',
      sackurTetrode: 'Sackur–Tetrode constant (1 K, 100 kPa)',
      elementaryCharge: 'Elementary charge',
      electricConstant: 'Vacuum electric permittivity',
      magneticConstant: 'Vacuum magnetic permeability',
      vacuumImpedance: 'Characteristic impedance of vacuum',
      coulomb: 'Coulomb constant',
      bohrMagneton: 'Bohr magneton',
      nuclearMagneton: 'Nuclear magneton',
      magneticFluxQuantum: 'Magnetic flux quantum',
      conductanceQuantum: 'Conductance quantum',
      inverseConductanceQuantum: 'Inverse conductance quantum',
      klitzing: 'Von Klitzing constant',
      electronMass: 'Electron mass',
      protonMass: 'Proton mass',
      neutronMass: 'Neutron mass',
      deuteronMass: 'Deuteron mass',
      bohrRadius: 'Bohr radius',
      fineStructure: 'Fine-structure constant',
      rydberg: 'Rydberg constant',
      classicalElectronRadius: 'Classical electron radius',
      hartreeEnergy: 'Hartree energy',
      quantumOfCirculation: 'Quantum of circulation',
      thomsonCrossSection: 'Thomson cross section',
      fermiCoupling: 'Fermi coupling constant',
      weakMixingAngle: 'Weak mixing angle',
      efimovFactor: 'Efimov factor',
      planckLength: 'Planck length',
      planckMass: 'Planck mass',
      planckTime: 'Planck time',
      planckCharge: 'Planck charge',
      planckTemperature: 'Planck temperature',
    },
  },
  /**
   * The Symbols catalogue's words (section 4, Symbols tab): each group's name,
   * and each button's hint, by its group and its spelling. A signature such as
   * `pow(x, y)` stays as a line writes it.
   */
  symbols: {
    groups: { greek: 'Greek', operators: 'Operators', functions: 'Functions', logic: 'Logic', forms: 'Sheet forms' },
    /** A Greek letter's hint and hover; one that is also a constant names it. */
    greek: 'type _ for a subscript',
    greekHover: (spelling: string) => `${spelling} — type _ for a subscript: ${spelling}_w`,
    greekConstantHover: (spelling: string, constant: string) =>
      `${spelling} — also the constant ${constant}; a sheet may take the name\ntype _ for a subscript: ${spelling}_w`,
    hints: {
      operators: {
        '+': 'plus',
        '-': 'minus',
        '*': 'times',
        '/': 'divided by',
        '^2': 'squared',
        '^': 'to the power',
        sqrt: 'square root',
        cbrt: 'cube root',
        nthRoot: 'nthRoot(x, n)',
        abs: 'absolute value',
        '!': 'factorial',
        '( )': 'brackets',
        '[ ]': 'a matrix, or an index',
        '<': 'less than',
        '>': 'greater than',
        '<=': 'less than or equal to',
        '>=': 'greater than or equal to',
      },
      functions: {
        exp: 'e to the power x',
        log: 'natural logarithm, or log(x, base)',
        log10: 'base-10 logarithm',
        log2: 'base-2 logarithm',
        pow: 'pow(x, y)',
        sin: 'sine',
        cos: 'cosine',
        tan: 'tangent',
        asin: 'inverse sine',
        acos: 'inverse cosine',
        atan: 'inverse tangent',
        atan2: 'atan2(y, x)',
        sinh: 'hyperbolic sine',
        cosh: 'hyperbolic cosine',
        tanh: 'hyperbolic tangent',
        min: 'smallest value',
        max: 'largest value',
        sum: 'sum of a list',
        mean: 'mean of a list',
        count: 'number of values in a list',
        round: 'round(x) or round(x, digits)',
        floor: 'round down',
        ceil: 'round up',
        sign: 'sign: -1, 0 or 1',
        mod: 'mod(x, y)',
        hypot: 'hypot(a, b)',
        factorial: 'n!',
      },
      logic: {
        if: 'if(cond, a, b)',
        '? :': 'cond ? a : b',
        '==': 'equal to',
        '!=': 'not equal to',
        and: 'both true',
        or: 'either true',
        not: 'not true',
        true: 'a condition that holds',
        false: 'a condition that fails',
        '" "': 'a text: "OK"',
      },
      forms: {
        solve: 'a solved value',
        for: 'a solve’s search range',
        '..': 'a range',
        step: 'a range’s step',
        table: 'table(a, b, …)',
        plot: 'plot(x, y1, …)',
        in: 'the result in a unit',
        '[ ]': 'a value out of a list',
        guess: 'a solve function’s starting value',
        symbols: 'names with no value, for a formula result',
      },
    },
  },
  /**
   * The formula library's words (section 8a, An entry): each group's name, by
   * its id, and each built-in entry's, by its id (`src/math/formulas.ts`): its
   * name (the block's title), a one-line description, a note on every input
   * and result line by the line's name, the assumptions comment line and the
   * keywords the search reads. A name in a note stays as a line writes it.
   * `placed` words a placed entry's own comment lines (section 8a, Placing an
   * entry), without their `#`.
   */
  formulas: {
    placed: {
      examples: 'Example values: replace them',
      source: (citation: string) => `Source: ${citation}`,
      /** An input "use yours" reuses (section 8a, Names already on the sheet), as its comment line. */
      usesYours: (name: string) => `${name}: uses yours, from above`,
      /** The toast at insert naming every input the user assigns only below the block. */
      alsoBelow: (names: readonly string[]) =>
        names.length === 1
          ? `${names[0]} is also set below this block; it uses its own example value.`
          : `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are also set below this block; it uses its own example values.`,
    },
    groups: {
      sectionProperties: 'Section properties',
      stress: 'Stress',
      beamDeflection: 'Beam deflection',
      buckling: 'Buckling',
      energyRotation: 'Energy and rotation',
      fluidMechanics: 'Fluid mechanics',
      electricityMagnetism: 'Electricity and magnetism',
    },
    entries: {
      rectangle: {
        name: 'Rectangle',
        description: 'Area, second moment of area and section modulus of a solid rectangle',
        notes: {
          b_r: 'width, along the bending axis',
          h_r: 'height, across the bending axis',
          A_r: 'area',
          I_r: 'second moment of area about the centroidal axis',
          W_r: 'elastic section modulus, I_r / (h_r / 2)',
        },
        assumptions: 'Solid section; bending about the centroidal axis parallel to b_r',
        keywords: ['rectangular section', 'cross-section', 'moment of inertia', 'second moment of area', 'section modulus', 'beam'],
      },
      hollowRectangle: {
        name: 'Hollow rectangle',
        description: 'Area, second moment of area and section modulus of a rectangular tube',
        notes: {
          b_o: 'outer width, along the bending axis',
          h_o: 'outer height, across the bending axis',
          b_i: 'inner width',
          h_i: 'inner height',
          A_h: 'area of the wall',
          I_h: 'second moment of area about the centroidal axis',
          W_h: 'elastic section modulus, I_h / (h_o / 2)',
        },
        assumptions: 'Inner and outer rectangles share their centre; bending about the centroidal axis parallel to b_o; sharp corners',
        keywords: ['rectangular hollow section', 'box section', 'RHS', 'SHS', 'rectangular tube', 'moment of inertia', 'section modulus'],
      },
      circle: {
        name: 'Solid circle',
        description: 'Area, second moment of area, section modulus and polar moment of a round bar',
        notes: {
          d_c: 'diameter',
          A_c: 'area',
          I_c: 'second moment of area about a diameter',
          W_c: 'elastic section modulus, I_c / (d_c / 2)',
          J_c: 'polar second moment of area, for torsion',
        },
        assumptions: 'Solid round section; any diameter is a centroidal axis',
        keywords: ['round bar', 'shaft', 'circular section', 'moment of inertia', 'polar moment', 'section modulus'],
      },
      tube: {
        name: 'Tube',
        description: 'Area, second moment of area, section modulus and polar moment of a round tube',
        notes: {
          d_o: 'outer diameter',
          d_i: 'inner diameter',
          A_t: 'area of the wall',
          I_t: 'second moment of area about a diameter',
          W_t: 'elastic section modulus, I_t / (d_o / 2)',
          J_t: 'polar second moment of area, for torsion',
        },
        assumptions: 'Concentric circles; any wall thickness, thin or thick',
        keywords: ['pipe', 'hollow shaft', 'circular hollow section', 'CHS', 'moment of inertia', 'polar moment', 'section modulus'],
      },
      iSection: {
        name: 'Symmetric I-section',
        description: 'Area, second moment of area and section modulus of an I-beam about its strong axis',
        notes: {
          h_ib: 'overall height',
          b_f: 'flange width',
          t_f: 'flange thickness',
          t_w: 'web thickness',
          A_ib: 'area',
          I_ib: 'second moment of area about the strong axis',
          W_ib: 'elastic section modulus, I_ib / (h_ib / 2)',
        },
        assumptions: 'Two equal flanges; square corners with no root fillets; bending about the axis parallel to the flanges',
        keywords: ['I-beam', 'H-beam', 'wide flange', 'IPE', 'W shape', 'strong axis', 'moment of inertia', 'section modulus'],
      },
      parallelAxis: {
        name: 'Parallel axis theorem',
        description: 'Second moment of area about an axis parallel to the centroidal one',
        notes: {
          I_g: 'second moment of area about the centroidal axis',
          A_g: 'area of the shape',
          d_g: 'distance between the two axes',
          I_a: 'second moment of area about the parallel axis',
        },
        assumptions: 'The two axes are parallel, and the first passes through the centroid',
        keywords: ['Steiner', 'transfer formula', 'composite section', 'moment of inertia', 'offset axis'],
      },
      euler: {
        name: 'Euler buckling',
        description: 'Critical load of a slender column, with an effective-length factor',
        notes: {
          E_y: "Young's modulus",
          I_z: 'least second moment of area of the section',
          L_b: 'length between the ends',
          K_b: 'effective-length factor: 1 pinned–pinned, 0.5 fixed–fixed, 0.7 fixed–pinned, 2 fixed–free',
          P_cr: 'critical (buckling) load',
        },
        assumptions: 'Straight, slender, elastic column loaded along its axis; slenderness above the Euler–Johnson transition',
        keywords: ['column', 'buckling', 'critical load', 'effective length', 'strut', 'compression member'],
      },
      slenderness: {
        name: 'Slenderness ratio',
        description: 'Radius of gyration, slenderness ratio and the Euler–Johnson transition',
        notes: {
          L_b: 'length between the ends',
          K_b: 'effective-length factor: 1 pinned–pinned, 0.5 fixed–fixed, 0.7 fixed–pinned, 2 fixed–free',
          I_z: 'least second moment of area of the section',
          A_z: 'area of the section',
          E_y: "Young's modulus",
          S_y: 'yield strength',
          r_g: 'least radius of gyration',
          lambda_s: 'slenderness ratio, K_b L_b / r_g',
          lambda_t: 'transition slenderness: Euler above it, Johnson below',
        },
        assumptions: 'Column loaded along its axis; the transition is where Euler gives S_y / 2',
        keywords: ['column', 'buckling', 'radius of gyration', 'slenderness', 'transition', 'Euler', 'Johnson'],
      },
      johnson: {
        name: 'Johnson buckling',
        description: 'Critical stress and load of an intermediate column, by the Johnson parabola',
        notes: {
          A_z: 'area of the section',
          S_y: 'yield strength',
          E_y: "Young's modulus",
          lambda_s: 'slenderness ratio, K L / r',
          S_cr: 'critical stress',
          P_J: 'critical load',
        },
        assumptions: 'Column loaded along its axis; slenderness below the Euler–Johnson transition',
        keywords: ['column', 'buckling', 'parabolic formula', 'intermediate column', 'critical stress', 'critical load'],
      },
      axialStress: {
        name: 'Axial stress',
        description: 'Normal stress in a bar loaded along its axis',
        notes: {
          F_a: 'axial force, positive in tension',
          A_s: 'cross-section area',
          sigma_a: 'normal stress, positive in tension',
        },
        assumptions: 'Load through the centroid; uniform stress, away from holes, notches and the load points',
        keywords: ['normal stress', 'tension', 'compression', 'tie', 'rod', 'force over area'],
      },
      bendingStress: {
        name: 'Bending stress',
        description: 'Normal stress at a distance from the neutral axis, M c / I',
        notes: {
          M_b: 'bending moment at the section',
          c_f: 'distance from the neutral axis to the fibre, the extreme fibre for the largest stress',
          I_b: 'second moment of area about the neutral axis',
          sigma_b: 'bending stress at that fibre',
        },
        assumptions: 'Straight beam, linear elastic; plane sections stay plane; bending about a principal axis',
        keywords: ['flexure formula', 'beam', 'extreme fibre', 'neutral axis', 'normal stress', 'Mc/I'],
      },
      transverseShear: {
        name: 'Transverse shear stress',
        description: 'Shear stress at a cut in a beam, V Q / (I b)',
        notes: {
          V_s: 'shear force at the section',
          Q_s: 'first moment of area, about the neutral axis, of the part beyond the cut',
          I_s: 'second moment of area of the whole section about the neutral axis',
          b_s: 'width of the section at the cut',
          tau_s: 'shear stress at the cut, averaged across its width',
        },
        assumptions: 'Straight beam, linear elastic; shear stress uniform across the width at the cut',
        keywords: ['shear stress', 'VQ/Ib', 'first moment of area', 'beam', 'shear force', 'neutral axis'],
      },
      torsion: {
        name: 'Torsion of a round shaft',
        description: 'Shear stress at the surface and angle of twist of a solid round shaft',
        notes: {
          T_t: 'torque',
          d_t: 'shaft diameter',
          L_t: 'length between the two sections',
          G_t: 'shear modulus',
          J_p: 'polar second moment of area',
          tau_t: 'shear stress at the surface',
          theta_t: 'angle of twist, in radians',
        },
        assumptions: 'Solid round shaft, linear elastic; constant torque and section along L_t',
        keywords: ['shaft', 'torque', 'twist', 'shear stress', 'polar moment', 'Tr/J', 'TL/GJ'],
      },
      pressureVessel: {
        name: 'Thin-walled pressure vessel',
        description: 'Hoop and axial stress in a thin cylinder under internal pressure',
        notes: {
          p_v: 'internal pressure, gauge',
          d_v: 'inner diameter',
          t_v: 'wall thickness',
          sigma_h: 'hoop (circumferential) stress',
          sigma_l: 'axial (longitudinal) stress, closed ends',
        },
        assumptions: 'Thin wall, t_v under about a tenth of the radius; closed ends; away from the ends and openings',
        keywords: ['cylinder', 'pipe', 'tank', 'boiler', 'hoop stress', 'longitudinal stress', 'internal pressure'],
      },
      principalStresses: {
        name: 'Principal stresses in 2D',
        description: 'Principal stresses and the largest in-plane shear stress of a plane stress state',
        notes: {
          sigma_x: 'normal stress on the x face, positive in tension',
          sigma_y: 'normal stress on the y face, positive in tension',
          tau_xy: 'shear stress on the x face, in the y direction',
          sigma_1: 'larger principal stress',
          sigma_2: 'smaller principal stress',
          tau_max: 'largest in-plane shear stress',
        },
        assumptions: 'Plane stress, no stress on the z face',
        keywords: ["Mohr's circle", 'plane stress', 'principal stress', 'maximum shear', 'stress transformation'],
      },
      vonMises: {
        name: 'Von Mises stress',
        description: 'Equivalent stress of a plane stress state, to compare with the yield strength',
        notes: {
          sigma_x: 'normal stress on the x face, positive in tension',
          sigma_y: 'normal stress on the y face, positive in tension',
          tau_xy: 'shear stress on the x face, in the y direction',
          sigma_vm: 'von Mises (equivalent) stress',
        },
        assumptions: 'Plane stress; ductile material, by the distortion-energy theory',
        keywords: ['equivalent stress', 'distortion energy', 'yield criterion', 'plane stress', 'Huber', 'Hencky'],
      },
      cantileverEndLoad: {
        name: 'Cantilever, end load',
        description: 'Largest moment and deflection of a cantilever with a point load at its free end',
        notes: {
          F_p: 'point load at the free end',
          L_b: 'span',
          E_y: "Young's modulus",
          I_z: 'second moment of area about the bending axis',
          M_max: 'largest bending moment, at the fixed end',
          y_max: 'largest deflection, at the free end',
        },
        assumptions: 'Prismatic, linear elastic beam; small deflections; its own weight left out',
        keywords: ['cantilever', 'point load', 'tip deflection', 'fixed end', 'beam'],
      },
      cantileverUniform: {
        name: 'Cantilever, uniform load',
        description: 'Largest moment and deflection of a cantilever under a uniform load',
        notes: {
          w_u: 'uniform load per length',
          L_b: 'span',
          E_y: "Young's modulus",
          I_z: 'second moment of area about the bending axis',
          M_max: 'largest bending moment, at the fixed end',
          y_max: 'largest deflection, at the free end',
        },
        assumptions: 'Prismatic, linear elastic beam; small deflections; its own weight left out',
        keywords: ['cantilever', 'distributed load', 'UDL', 'tip deflection', 'fixed end', 'beam'],
      },
      simplyCentreLoad: {
        name: 'Simply supported, centre load',
        description: 'Largest moment and deflection of a simply supported beam with a point load at midspan',
        notes: {
          F_p: 'point load at midspan',
          L_b: 'span',
          E_y: "Young's modulus",
          I_z: 'second moment of area about the bending axis',
          M_max: 'largest bending moment, at midspan',
          y_max: 'largest deflection, at midspan',
        },
        assumptions: 'Prismatic, linear elastic beam; small deflections; its own weight left out',
        keywords: ['simply supported', 'point load', 'midspan', 'pinned', 'beam'],
      },
      simplyOffCentreLoad: {
        name: 'Simply supported, off-centre load',
        description: 'Largest moment and deflection of a simply supported beam with a point load anywhere on the span',
        notes: {
          F_p: 'point load',
          a_p: 'distance from the load to the nearer support, at most L_b / 2',
          L_b: 'span',
          E_y: "Young's modulus",
          I_z: 'second moment of area about the bending axis',
          M_max: 'largest bending moment, under the load',
          y_max: 'largest deflection',
          x_max: 'where the deflection is largest, from the farther support',
        },
        assumptions: 'Prismatic, linear elastic beam; small deflections; its own weight left out',
        keywords: ['simply supported', 'point load', 'eccentric load', 'pinned', 'beam'],
      },
      simplyUniform: {
        name: 'Simply supported, uniform load',
        description: 'Largest moment and deflection of a simply supported beam under a uniform load',
        notes: {
          w_u: 'uniform load per length',
          L_b: 'span',
          E_y: "Young's modulus",
          I_z: 'second moment of area about the bending axis',
          M_max: 'largest bending moment, at midspan',
          y_max: 'largest deflection, at midspan',
        },
        assumptions: 'Prismatic, linear elastic beam; small deflections; its own weight left out',
        keywords: ['simply supported', 'distributed load', 'UDL', 'pinned', 'beam'],
      },
      fixedUniform: {
        name: 'Fixed-fixed, uniform load',
        description: 'Largest moment and deflection of a beam fixed at both ends under a uniform load',
        notes: {
          w_u: 'uniform load per length',
          L_b: 'span',
          E_y: "Young's modulus",
          I_z: 'second moment of area about the bending axis',
          M_max: 'largest bending moment, at the fixed ends',
          y_max: 'largest deflection, at midspan',
        },
        assumptions: 'Prismatic, linear elastic beam; small deflections; its own weight left out',
        keywords: ['fixed-fixed', 'built-in', 'encastré', 'distributed load', 'UDL', 'beam'],
      },
      angularVelocity: {
        name: 'Angular velocity and rim speed',
        description: 'Angular velocity from a speed in rpm, and the speed of a point at a radius',
        notes: {
          n_s: 'rotational speed',
          r_w: 'radius of the point, such as a wheel rim',
          omega_s: 'angular velocity, in radians per second',
          v_r: 'speed of the point at r_w, along its path',
        },
        assumptions: 'Rotation about a fixed axis; 1/s here is radians per second, so omega_s can go straight into P = T omega',
        keywords: ['rpm', 'revolutions per minute', 'omega', 'rotational speed', 'peripheral speed', 'tangential velocity', 'v = omega r'],
      },
      powerTorque: {
        name: 'Power from torque',
        description: 'Power carried by a rotating shaft, P = T omega',
        notes: {
          T_s: 'torque on the shaft',
          omega_s: 'angular velocity, in radians per second (from rpm: 2 pi n)',
          P_s: 'power',
        },
        assumptions: 'Steady torque and speed; omega_s in radians per second, never the rpm itself',
        keywords: ['shaft power', 'torque', 'rotational power', 'motor', 'P = T omega', 'kW'],
      },
      torqueForce: {
        name: 'Torque from force',
        description: 'Torque of a force about an axis, T = F r',
        notes: {
          F_t: 'force',
          r_t: 'lever arm, perpendicular from the axis to the line of the force',
          T_f: 'torque about the axis',
        },
        assumptions: 'r_t is perpendicular to the force; for an arm at an angle, take its perpendicular part',
        keywords: ['moment of a force', 'lever arm', 'wrench', 'torque', 'T = F r', 'couple'],
      },
      powerForceSpeed: {
        name: 'Power from force and speed',
        description: 'Power of a force moving its point at a speed, P = F v',
        notes: {
          F_d: 'force along the motion',
          v_d: 'speed of the point where the force acts',
          P_d: 'power',
        },
        assumptions: 'Force along the direction of motion; steady force and speed',
        keywords: ['power', 'drive force', 'traction', 'conveyor', 'hoist', 'P = F v'],
      },
      kineticEnergy: {
        name: 'Kinetic energy',
        description: 'Energy of a mass moving at a speed, ½ m v²',
        notes: {
          m_k: 'mass',
          v_k: 'speed',
          E_k: 'kinetic energy',
        },
        assumptions: 'Translation only, at speeds far below that of light',
        keywords: ['kinetic energy', 'moving mass', 'impact', 'braking', '1/2 m v^2'],
      },
      rotationalEnergy: {
        name: 'Rotational kinetic energy',
        description: 'Moment of inertia of a solid disc, and its energy spinning, ½ I omega²',
        notes: {
          m_d: 'mass of the disc',
          r_d: 'radius of the disc',
          omega_d: 'angular velocity, in radians per second (from rpm: 2 pi n)',
          I_d: 'mass moment of inertia about its axis',
          E_r: 'rotational kinetic energy',
        },
        assumptions: 'Solid uniform disc or cylinder spinning about its own axis',
        keywords: ['flywheel', 'rotating disc', 'mass moment of inertia', 'spinning', '1/2 I omega^2'],
      },
      potentialEnergy: {
        name: 'Potential energy',
        description: 'Energy of a mass raised through a height, m g h',
        notes: {
          m_l: 'mass',
          h_p: 'height raised',
          E_p: 'gravitational potential energy',
        },
        assumptions: 'Standard gravity (gravity, 9.80665 m/s²); h_p small next to the Earth radius',
        keywords: ['gravitational energy', 'height', 'lifting', 'm g h', 'hoist', 'elevation'],
      },
      volumetricFlow: {
        name: 'Volumetric flow',
        description: 'Volume flow through a round pipe at a mean velocity, Q = A v',
        notes: {
          D_i: 'inner diameter',
          v_m: 'mean velocity over the section',
          A_i: 'flow area',
          Q_v: 'volumetric flow rate',
        },
        assumptions: 'Full round pipe; v_m is the mean over the section, not the centre-line velocity',
        keywords: ['flow rate', 'discharge', 'Q = A v', 'pipe flow', 'continuity', 'L/s'],
      },
      massFlow: {
        name: 'Mass flow',
        description: 'Mass flow from a volumetric flow and the fluid density',
        notes: {
          rho_w: 'fluid density',
          Q_v: 'volumetric flow rate',
          m_f: 'mass flow rate',
        },
        assumptions: 'Density uniform over the section',
        keywords: ['mass flow rate', 'm dot', 'continuity', 'kg/s', 'density'],
      },
      hydrostaticPressure: {
        name: 'Hydrostatic pressure',
        description: 'Gauge pressure at a depth in a liquid at rest, rho g h',
        notes: {
          rho_w: 'liquid density',
          h_w: 'depth below the free surface',
          p_h: 'gauge pressure at that depth (add the air pressure for absolute)',
        },
        assumptions: 'Liquid at rest, constant density; standard gravity; gauge pressure, zero at the free surface',
        keywords: ['depth', 'head', 'rho g h', 'tank', 'water column', 'gauge pressure'],
      },
      bernoulli: {
        name: 'Bernoulli',
        description: 'Pressure downstream from the pressure, speed and height upstream',
        notes: {
          p_1: 'pressure at point 1',
          v_1: 'velocity at point 1',
          z_1: 'height of point 1 above a datum',
          v_2: 'velocity at point 2',
          z_2: 'height of point 2 above the same datum',
          rho_w: 'fluid density',
          p_2: 'pressure at point 2',
        },
        assumptions: 'Steady, incompressible, inviscid flow along a streamline; no pump or turbine between 1 and 2',
        keywords: ['energy equation', 'streamline', 'pressure head', 'velocity head', 'elevation', 'venturi'],
      },
      reynolds: {
        name: 'Reynolds number',
        description: 'Ratio of inertial to viscous forces in a pipe, rho v D / mu',
        notes: {
          rho_w: 'fluid density',
          v_m: 'mean velocity',
          D_i: 'inner diameter (for another section, its hydraulic diameter, 4 A / perimeter)',
          mu_w: 'dynamic viscosity (with the kinematic viscosity nu = mu / rho, Re = v D / nu)',
          Re_d: 'Reynolds number, dimensionless',
        },
        assumptions: 'Full pipe; the flow regime it marks depends on the source and the case, so none is stated here',
        keywords: ['Re', 'laminar', 'turbulent', 'viscosity', 'kinematic viscosity', 'hydraulic diameter', 'dimensionless'],
      },
      darcyWeisbach: {
        name: 'Darcy–Weisbach head loss',
        description: 'Friction head loss and pressure loss along a pipe, from the Darcy friction factor',
        notes: {
          f_D: 'Darcy friction factor (Moody chart)',
          L_p: 'pipe length',
          D_i: 'inner diameter',
          v_m: 'mean velocity',
          rho_w: 'fluid density',
          h_f: 'head loss',
          dp_f: 'pressure loss',
        },
        assumptions: 'Steady, full pipe; Darcy, not Fanning (f_D = 4 f_F); fittings and valves left out',
        keywords: ['friction loss', 'head loss', 'pressure drop', 'Moody', 'friction factor', 'pipe flow'],
      },
      hydraulicPower: {
        name: 'Hydraulic power',
        description: 'Power given to a fluid by a pressure rise at a flow, P = Q dp',
        notes: {
          Q_v: 'volumetric flow rate',
          dp_p: 'pressure rise across the pump',
          P_h: 'hydraulic (fluid) power; the shaft power is this over the pump efficiency',
        },
        assumptions: 'Incompressible fluid; P_h is the power in the fluid, before the pump and motor losses',
        keywords: ['pump power', 'fluid power', 'P = Q dp', 'pump', 'efficiency', 'hydraulics'],
      },
      ohmsLaw: {
        name: "Ohm's law with power",
        description: 'Voltage across a resistor carrying a current, U = R I, and the power it turns to heat',
        notes: {
          R_o: 'resistance',
          I_R: 'current through the resistor',
          U_R: 'voltage across the resistor',
          P_R: 'power turned to heat, U_R I_R = I_R² R_o',
        },
        assumptions: 'Linear resistor at a steady current (DC, or rms values with AC)',
        keywords: ['resistance', 'voltage drop', 'current', 'U = R I', 'V = I R', 'power dissipation', 'joule heating'],
      },
      resistors: {
        name: 'Series and parallel resistors',
        description: 'Equivalent resistance of three resistors in series and in parallel',
        notes: {
          R_1: 'first resistance',
          R_2: 'second resistance',
          R_3: 'third resistance',
          R_s: 'equivalent resistance in series',
          R_p: 'equivalent resistance in parallel',
        },
        assumptions: 'Linear resistors; for two, set R_3 very large in parallel and drop it in series',
        keywords: ['equivalent resistance', 'series', 'parallel', 'resistor network', 'conductance'],
      },
      rcTimeConstant: {
        name: 'RC time constant',
        description: 'Time constant of a resistor charging or discharging a capacitor',
        notes: {
          R_c: 'resistance in the charging path',
          C_c: 'capacitance',
          tau_c: 'time constant: about 63% charged after one, about 99% after five',
        },
        assumptions: 'Ideal resistor and capacitor, charged from a constant voltage through R_c',
        keywords: ['tau', 'RC circuit', 'charging', 'discharging', 'filter', 'time constant'],
      },
      storedEnergy: {
        name: 'Energy in a capacitor and an inductor',
        description: 'Energy stored in a charged capacitor, ½ C U², and in an inductor carrying a current, ½ L I²',
        notes: {
          C_c: 'capacitance',
          U_c: 'voltage across the capacitor',
          L_i: 'inductance',
          I_i: 'current through the inductor',
          E_C: 'energy stored in the capacitor',
          E_L: 'energy stored in the inductor',
        },
        assumptions: 'Ideal, linear capacitor and inductor',
        keywords: ['stored energy', 'capacitor', 'inductor', 'coil', '1/2 C U^2', '1/2 L I^2'],
      },
      conductorForce: {
        name: 'Force on a conductor',
        description: 'Force on a straight wire carrying a current in a magnetic field, F = B I L sin(theta)',
        notes: {
          B_f: 'magnetic flux density',
          I_f: 'current in the wire',
          L_f: 'length of wire in the field',
          theta_f: 'angle between the wire and the field',
          F_B: 'force on the wire, square to both',
        },
        assumptions: 'Straight wire in a uniform field',
        keywords: ['Lorentz force', 'motor', 'magnetic force', 'F = B I L', 'flux density', 'tesla'],
      },
      threePhasePower: {
        name: 'Three-phase power',
        description: 'Real power of a balanced three-phase load from line voltage, line current and the phase angle',
        notes: {
          U_L: 'line-to-line voltage (rms)',
          I_L: 'line current (rms)',
          phi_p: 'phase angle between each phase voltage and its current; cos(phi_p) is the power factor',
          P_3: 'real (active) power',
        },
        assumptions: 'Balanced, sinusoidal; holds for star and delta alike',
        keywords: ['3-phase', 'three phase', 'power factor', 'cos phi', 'line voltage', 'active power', 'motor'],
      },
    } satisfies Readonly<Record<string, FormulaWords>>,
  },
  /** The typing suggestions' details (section 4, While editing a line, Suggestions). */
  suggest: {
    boldRow: 'bold row',
    underlinedRow: 'underlined row',
    textColor: 'text colour',
    highlight: 'highlight',
    boldComment: 'bold comment',
    upright: 'not italic',
    underlinedComment: 'underlined comment',
    size: (size: string, px: number) => `size ${size}, ${px} px`,
    if: 'a rule: the format applies while true',
    solveFunction: (signature: string) => `${signature} · solve function`,
    error: 'error',
    unit: 'unit',
    electrical: 'Electrical',
  },
  /**
   * The web's file dialogs and their messages (section 13, App; section 7). A
   * `<reason>` the browser gives passes through as it arrives; `reasons` are
   * the ones the app words itself.
   */
  dialogs: {
    /** The recovery copy's question; `name` is null for an untitled sheet. */
    restore: (name: string | null) =>
      name ? `Restore unsaved changes to ${name}?` : 'Restore unsaved changes to an untitled sheet?',
    /** Opening with unsaved changes; `name` is the file's, `Untitled.excalimathpad` unsaved. */
    saveChanges: (name: string) => `Save changes to ${name}?`,
    /** Saving over a file that something else has changed. */
    fileChanged: (name: string) => `${name} has changed on disk since this sheet read it. Overwrite it?`,
    overwrite: 'Overwrite',
    restoreButton: 'Restore',
    discard: 'Discard',
    save: 'Save',
    dontSave: "Don't save",
    cancel: 'Cancel',
    /** A new version is ready (section 12, Updates). */
    update: 'A new version of Excalimathpad is ready. Reload to use it?',
    reload: 'Reload',
    later: 'Later',
    newer: 'This sheet was saved by a newer Excalimathpad. Update the app.',
    notASheet: "This file isn't a sheet, so it wasn't opened.",
    saveFailed: (name: string, reason: string) => `Couldn't save ${name}: ${reason}`,
    openFailed: (reason: string) => `Couldn't open the file: ${reason}`,
    reasons: {
      writeRefused: 'permission to write the file was refused',
      cannotWriteBack: 'this browser cannot write back to a file',
      cannotReadAgain: 'this browser cannot read a file again',
      /** The recovery copy's three (`recovery.ts`). */
      storeWontOpen: 'IndexedDB would not open',
      storeFailed: 'IndexedDB transaction failed',
      storeAborted: 'IndexedDB transaction aborted',
    },
  },
  /** The print view's own words (section 11, Furniture) and Print…'s notice (section 13, App). */
  printView: {
    /** The footer's page count, at its right; the date beside it is ISO in both languages. */
    pageOf: (page: number, pages: number) => `${page} of ${pages}`,
    failed: "The pages couldn't be built, so nothing was printed.",
  },
  /**
   * Export… (section 11a, 0.14.0; section 13, Export): the chooser, its
   * area line, and Copy's and Save…'s notices.
   */
  export: {
    heading: 'Export',
    close: 'Close',
    closeTitle: 'Close (Esc)',
    picture: 'Picture',
    copy: 'Copy',
    save: 'Save…',
    pages: 'Pages (PDF)',
    exportPages: 'Export pages…',
    /** The grey line under Picture: what the picture holds, read as the chooser opens or an area is picked. */
    area: {
      selection: 'Of the selection',
      sheet: 'Of the whole sheet',
      empty: 'The sheet is empty',
      picked: 'Of the area you picked',
      blank: 'Nothing in the area you picked',
    },
    /** Picks the picture's area by a drag on the sheet (0.14.1), then what the sheet says meanwhile. */
    pickArea: 'Pick an area…',
    pickHint: 'Drag over the area you want in the picture.',
    cancel: 'Cancel',
    cancelTitle: 'Cancel (Esc)',
    copied: 'Picture copied.',
    notMade: "The picture couldn't be made, so nothing was copied.",
    /** `reason` as the browser or Obsidian gives it (section 8, Language), or `noClipboard`. */
    copyFailed: (reason: string) => `Couldn't copy the picture: ${reason}`,
    /** Save… done, in a vault: the new file's path in the vault. */
    saved: (path: string) => `Saved ${path}`,
    notMadeSave: "The picture couldn't be made, so nothing was saved.",
    /** A picture's write that fails: its name, and `reason` as it arrives. */
    saveFailed: (name: string, reason: string) => `Couldn't save ${name}: ${reason}`,
    /** Copy's own reason, where the window has no clipboard to write a picture to. */
    noClipboard: "this window can't write a picture to the clipboard",
    /** An untitled sheet's picture's name. */
    untitled: 'Untitled.png',
    /** The web Save picker's file type. */
    pickerType: 'PNG picture',
  },
  /**
   * Unexpected failures (section 4; section 13, Unexpected failures). The text
   * Copy details copies is not here: it stays English in both (`details.ts`).
   */
  failure: {
    element: 'this element hit an unexpected error in Excalimathpad',
    chart: 'this chart hit an unexpected error in Excalimathpad',
    tab: 'this tab hit an unexpected error in Excalimathpad',
    view: 'This sheet hit an unexpected error in Excalimathpad.',
    kept: 'Your sheet is kept up to the last finished line.',
    typing: 'You were typing:',
    reload: 'Reload the sheet',
    copyDetails: 'Copy details',
    copy: 'Copy',
    copied: 'Copied',
    report: 'Report this error',
  },
  /** A rename's offer on a committed line, its row on a phone and the toast after a rename (section 13, Rename and Language). */
  offer: {
    /** The card's question as plain text: its accessible name. */
    ask: (from: string, to: string, count: number) => `Rename ${from} to ${to} in ${count === 1 ? '1 line' : `${count} lines`}?`,
    /**
     * The card's question as drawn: the names show as code and the count is a
     * button, each where the language puts it among the words.
     */
    question: <T>(from: T, to: T, count: T): (string | T)[] => ['Rename ', from, ' to ', to, ' ', count, '?'],
    /** The count, after the names: it opens the list of lines. */
    count: (count: number) => (count === 1 ? 'in 1 line' : `in ${count} lines`),
    rename: 'Rename',
    keep: (from: string) => `Keep ${from}`,
    /** On a phone, with more than one offer waiting. */
    of: (index: number, total: number) => `${index} of ${total}`,
    results: (count: number) => (count === 1 ? 'This changes 1 result:' : `This changes ${count} results:`),
    /** A listed line's place: its element's title, else its place in reading order (from 1), and the line (from 1). */
    where: (title: string | null, element: number, line: number) => `${title ?? `Element ${element}`}, line ${line}`,
    /** The toast after a rename, from the form or the offer; on touch there is no Ctrl+Z to name. */
    renamed: (from: string, to: string, count: number, touch: boolean) =>
      `Renamed ${from} to ${to} in ${count === 1 ? '1 line' : `${count} lines`}. ${touch ? 'Undo' : 'Ctrl+Z'} takes it back.`,
  },
  /** The unit slot's field and list (section 5, Unit slot). Unit symbols stay as they are. */
  unitSlot: {
    field: 'Unit',
    list: 'Units',
    sheetUnits: 'Sheet units',
  },
  /** A plot's settings popover (section 10, Plots). The clause words a line holds stay as typed. */
  plotSettings: {
    dialog: 'Plot settings',
    mark: 'Mark',
    point: 'Point',
    circle: 'Circle',
    seriesNames: 'Series names',
    legend: 'Legend',
    atLineEnds: 'At line ends',
    points: 'Points',
    axis: (axis: string) => `${axis} axis`,
    scale: (axis: string) => `${axis} scale`,
    linear: 'Linear',
    log: 'Log',
    from: (axis: string) => `${axis} from`,
    to: (axis: string) => `${axis} to`,
    auto: 'auto',
    equalScales: 'Equal scales',
    size: 'Size',
    title: 'Title',
    none: 'None',
  },
  /**
   * The Math assistant's setup card (section 8, Math assistant, The setup card;
   * section 13, Math assistant; 0.7.0). `host` is the host of the setup's
   * address. A provider's name is the same in both languages. The three key
   * pages in the cost lines are plain text, never a link: the bundle names a
   * provider's host after `https://` only in its constant (section 12a).
   */
  assistant: {
    about:
      'The Math assistant reads this sheet and answers, through an AI provider you choose, with your own key. Until you save a setup, Excalimathpad sends nothing. After that, your message and the sheet go to the provider only when you press Send.',
    provider: 'Provider',
    address: 'Address',
    key: 'API key',
    model: 'Model',
    other: 'Other (type an address)',
    save: 'Save',
    checkKey: 'Check key',
    showModels: 'Show models',
    replace: 'Replace',
    remove: 'Remove',
    forget: 'Forget this setup',
    showKey: 'Show the key',
    hideKey: 'Hide the key',
    savedKey: (ending: string) => `Saved key ending ${ending}`,
    sessionKey: (ending: string) => `Key for this session, ending ${ending}`,
    /** Why Save refuses. */
    refused: {
      notUrl: "This isn't an address.",
      notHttps:
        'The address must start with https://. http:// is allowed only for this computer (localhost, 127.0.0.1 or [::1]).',
      /** The same on a phone or a tablet. */
      notHttpsMobile:
        'The address must start with https://. http:// is allowed only for this device (localhost, 127.0.0.1 or [::1]).',
      credentials: "The address can't hold a user name or a password.",
      keySpaces: "A key can't have spaces or line breaks inside.",
      noModel: "Type the model's name, or press Show models.",
    },
    /** What a key needs and about what a message costs, by provider; `other` is a typed address. */
    cost: {
      anthropic:
        'Needs an API key from console.anthropic.com with prepaid credits. About 1 to 5 US cents a message with Sonnet 5.5. Claude Max and Ultra include monthly API credits once you link your plan (claude.ai › Settings › Billing).',
      openai:
        'Needs an API key from platform.openai.com/api-keys with prepaid credits. About 3 to 4 US cents a message with gpt-6.2-sol.',
      google:
        'Needs an API key from aistudio.google.com/apikey. About 2 to 3 US cents a message with gemini-4-hydrogen on a paid key.',
      openrouter:
        'Needs an API key from openrouter.ai/settings/keys with bought credits, on which OpenRouter charges 5.5%. About 4 to 5 US cents a message with Sonnet 5.5.',
      other: 'Your provider sets the price. Each message sends the Math guide and your whole sheet.',
    },
    /** Under each built-in's cost line, while new math elements are in the build (section 8, Proposals). */
    costDrafted: 'A drafted sheet costs more: about 3 to 14 US cents, and more when the app asks for one repair.',
    /** Under each provider's cost line, from the third slice (section 8, Attachments). */
    costFiles: 'A picture or a PDF costs more, and goes again with every later message until you take it off.',
    keeps: (host: string) => `${host} keeps what you send under its own terms.`,
    /** Where the key is kept, on the web and in the plugin, on a computer and on a phone or a tablet. */
    keptWeb:
      'Kept in this browser only. Anyone using this browser profile can send with it; remove it when you leave a shared computer.',
    keptVault:
      "Kept on this device only, in Obsidian's keychain. Anyone using this Obsidian, and other plugins in it, can read it; remove it when you leave a shared computer.",
    keptMobile:
      "Kept on this device only, in Obsidian's keychain. Anyone using Obsidian on it, and other plugins in it (before Obsidian 1.16.1, in any vault on it), can read it; remove it before you lend or pass on this device.",
    confidential: (host: string) =>
      `Each Send gives ${host} your whole sheet and the files you attach. Send only what you're allowed to share with an outside AI service.`,
    /** Another provider chosen while a key is saved. */
    change: (host: string) => `Change the provider? The key saved for ${host} is forgotten.`,
    cancel: 'Cancel',
    changeProvider: 'Change',
    keyRemoved: 'Key removed from this device.',
    /** The store threw: the setup is held for the session, and the store's error follows. */
    cantKeepWeb: "This device couldn't keep the key, so it is used until you close this tab and then forgotten.",
    cantKeepVault: "This device couldn't keep the key, so it is used until you close Obsidian and then forgotten.",
    needsObsidian: 'The Math assistant needs Obsidian 1.11.4 or later.',
    /** A listing over the cap (section 8, What a Send carries): both numbers, and nothing goes. */
    tooLong: (length: number, limit: number) =>
      `This sheet is too long to send: ${groupedNumber(Math.trunc(length), 'en')} characters, and the limit is ${groupedNumber(Math.trunc(limit), 'en')}. Nothing was sent.`,
    /** Check key's answers, in the card. */
    accepted: (host: string) => `${host} accepted this key.`,
    refusedThis: (host: string) => `${host} refused this key.`,
    modelsFailed: (host: string) => `Couldn't list ${host}'s models. Type the model's name.`,
    /** The first request to a host this device hasn't confirmed (section 12a): the confirm. */
    first: {
      /** `files`: how many the Send carries, if any (the third slice). */
      send: (host: string, files = 0) =>
        files > 0
          ? `Your message, the conversation, this whole sheet and ${files === 1 ? '1 file' : `${files} files`} go to ${host}.`
          : `Your message, the conversation and this whole sheet go to ${host}.`,
      models: (host: string) => `Your key goes to ${host} to list its models.`,
      check: (host: string) => `Your key goes to ${host} to check it.`,
      /** For a typed address, after the first sentence; a built-in's is `keeps`, with its name. */
      unknown: 'Excalimathpad knows nothing about this address.',
      sendButton: 'Send',
      continueButton: 'Continue',
    },
    /** The empty conversation: what it does, then that it isn't saved. */
    emptyAbout: 'Ask about this sheet. The assistant reads it and answers; it writes nothing to the sheet by itself.',
    emptySaved: "This conversation isn't saved: it ends when the sheet closes.",
    suggested: ['Check this sheet', 'What is missing?', 'Explain this sheet'],
    /** The fourth suggested question (the second slice): it fills the field and sends nothing. */
    suggestedDraft: 'Draft a sheet for…',
    placeholder: 'Ask about this sheet',
    fieldHint: 'Enter sends · Shift+Enter starts a new line',
    /** The same with a phone's or a tablet's on-screen keyboard up. */
    fieldHintMobile: 'Return starts a new line · Tap Send to send',
    send: 'Send',
    stop: 'Stop',
    newChat: 'New chat',
    tryAgain: 'Try again',
    keyButton: 'Provider and key',
    /** Above the field: what Send will carry, and to whom. */
    goesWith: (elements: number, lines: number, texts: number, host: string, files: FilesGoing | null = null) =>
      `Goes with your message: the sheet (${elements === 1 ? '1 math element' : `${elements} math elements`}, ${lines === 1 ? '1 line' : `${lines} lines`}, ${texts === 1 ? '1 text' : `${texts} texts`}), the Math guide${files ? `, this conversation and ${filesEn(files)}` : ' and this conversation'}, to ${host}.`,
    goesWithEmpty: (host: string, files: FilesGoing | null = null) =>
      `Goes with your message: the Math guide${files ? `, this conversation and ${filesEn(files)}` : ' and this conversation'}, to ${host}. The sheet is empty.`,
    /** One math element in that line's list, when pressed. */
    goesElement: (name: string, lines: number) => `${name} · ${lines === 1 ? '1 line' : `${lines} lines`}`,
    goesNote: 'Sent to the provider only when you press Send.',
    reading: 'Reading the sheet…',
    stillWaiting: (host: string) => `Still waiting for ${host}. Stop ends it.`,
    stopped: 'Stopped.',
    cutShort: 'The answer was cut short.',
    /** A failed answer (section 13, Math assistant). */
    noAnswer: (host: string) => `No answer from ${host}. You may be offline, or it refused your key.`,
    noAnswerAgain: (host: string, origin: string) =>
      `No answer from ${host}. You may be offline, the address may be wrong, or it doesn't accept calls from this app. It must allow requests from ${origin}.`,
    offline: "You're offline.",
    refusedKey: (host: string) => `${host} refused this key. Enter it again in the assistant's settings.`,
    retired: (provider: string) =>
      `This version's model was retired by ${provider}. Update Excalimathpad, or type another model in the assistant's settings.`,
    unknownModel: (provider: string, name: string) => `${provider} doesn't know the model "${name}". Check its name, or press Show models.`,
    noCredit: 'No credit left.',
    noCreditAnthropic: "On Claude Max or Ultra, link your plan's API credits (claude.ai › Settings › Billing).",
    /** A provider's own words, quoted as they arrived. */
    said: (provider: string, said: string) => `${provider} said: "${said}"`,
    /**
     * An answer (section 8, An answer): a chip whose line, or text, changed since it was sent.
     * English says both alike; Português agrees with linha or texto.
     */
    changed: (name: string, _kind: 'line' | 'text') => `${name} · changed`,
    /** A block of suggested lines: its mark, and each line's Copy and what it says once pressed. */
    notRun: 'not run by the app',
    copy: 'Copy',
    copied: 'Copied',
    /** Under a sent message; the listing opened from it, its heading and its last line. */
    sentWith: (elements: number, lines: number, texts: number, files: FilesGoing | null = null) =>
      `Sent with this: ${elements === 1 ? '1 math element' : `${elements} math elements`}, ${lines === 1 ? '1 line' : `${lines} lines`}, ${texts === 1 ? '1 text' : `${texts} texts`}${files ? `, ${filesEn(files)}` : ''}`,
    sentWithEmpty: 'Sent with this: an empty sheet',
    /** An empty sheet's Send that carried files. */
    sentWithEmptyFiles: (files: FilesGoing) => `Sent with this: an empty sheet, ${filesEn(files)}`,
    sentHeading: 'The sheet as it was sent',
    sentLast: "The Math guide and the assistant's instructions went with it.",
    /**
     * Attachments, the third slice (section 8, Attachments; section 13, Math assistant:
     * Attachments). A size is worded by `fileSize`, with the language's decimal mark.
     */
    files: {
      /** The paperclip's name. */
      attach: 'Attach a picture or a PDF',
      /** While a file is dragged over the tab. */
      dropHere: 'Drop a picture or a PDF here',
      /** A pasted picture's name. */
      pasted: 'Pasted picture',
      /** An iPhone's or an iPad's camera photo, which the system names `image.jpg`. */
      camera: 'Camera photo',
      /** A chip: its number, its name and its size. */
      chip: (number: number, name: string, size: number) => `${number} · ${name} · ${fileSize(size, 'en')}`,
      /** A chip's ✕ before Send. */
      remove: 'Remove',
      /** Why a file isn't attached. */
      tooBig: (name: string, size: number, most: number, picture: boolean) =>
        `${name} is ${fileSize(size, 'en')}, and ${picture ? 'a picture' : 'a PDF'} can be ${megabytes(most)} at most.`,
      notType: (name: string) => `${name} isn't a type the Math assistant takes: PNG, JPEG, WebP, GIF or PDF.`,
      tooMany: (most: number) => `A message takes ${most} files at most.`,
      conversationFull: (name: string, size: number, most: number, now: number) =>
        `${name} is ${fileSize(size, 'en')}, and this conversation's files can be ${megabytes(most)} at most together (${fileSize(now, 'en')} now). Take one off, or start a new chat.`,
      noPdf: (host: string) => `${host} takes no PDF here. Attach pictures of the pages instead.`,
      unreadable: (name: string) => `Couldn't read ${name}.`,
      /** A sent file's control, and what its chip reads once taken off later Sends. */
      dontSend: "Don't send again",
      sendAgain: 'Send again',
      notSent: 'not sent again',
      /** Each file in "Sent with this", opened: its name, its size and the name it was sent under. */
      sentAs: (name: string, size: number, sent: string) => `${name}, ${fileSize(size, 'en')}, sent as ${sent}`,
      /** Under a provider's quoted error, when the Send carried a picture. */
      noPictures: 'This model may not take pictures.',
      /** The ready request above the field, while a file is attached and the field is empty: it fills the field. */
      ready: 'Turn this into a sheet',
    },
    /** A proposal's card (section 8, Proposals, The card; section 13, Math assistant: Proposals). */
    proposal: {
      /** Its heading: the line changes, then the new math elements (with their lines when there are no changes). */
      heading: (changes: number, elements: number, lines: number) =>
        `Proposal: ${[
          changes > 0 ? (changes === 1 ? '1 line change' : `${changes} line changes`) : null,
          elements > 0 ? (elements === 1 ? '1 math element' : `${elements} math elements`) : null,
          elements > 0 && changes === 0 ? (lines === 1 ? '1 line' : `${lines} lines`) : null,
        ]
          .filter((part) => part !== null)
          .join(', ')}`,
      changes: 'Line changes',
      elements: 'New math elements',
      insertAll: (errors: number) => (errors === 0 ? 'Insert all' : `Insert with ${errors === 1 ? '1 error' : `${errors} errors`}`),
      apply: (error: boolean): string => (error ? 'Apply with error' : 'Apply'),
      applyAll: (count: number, withErrors: number) =>
        withErrors === 0 ? `Apply all ${count}` : `Apply all ${count}, ${withErrors} with ${withErrors === 1 ? 'an error' : 'errors'}`,
      /** A new element's row: its title (or its position, as the panel names it) and its line count. */
      elementRow: (name: string, lines: number) => `${name} · ${lines === 1 ? '1 line' : `${lines} lines`}`,
      /** Each name a new element assigns again, with both values where they are values. */
      reassigned: (names: readonly { name: string; sheet: string | null; here: string | null }[]) =>
        `Assigns again names the sheet has: ${names
          .map(({ name, sheet, here }) => (sheet !== null && here !== null ? `${name} (sheet: ${sheet}, here: ${here})` : name))
          .join(', ')}`,
      assumed: (count: number) => (count === 1 ? '1 assumed input, highlighted.' : `${count} assumed inputs, highlighted.`),
      checkSource: "Check each value you didn't give at its source.",
      /** Under the heading when its Send carried files: their names shown, in order. */
      readFrom: (names: readonly string[]) =>
        `Read from ${listOf(names, 'and')}. A scan or handwriting can be misread: check each value against the file.`,
      notFit: 'This line changed since the answer.',
      /** Under a change: the results it alone changes below it, and the lines among them it breaks (amber). */
      changesBelow: (results: number) => `Changes ${results === 1 ? '1 result' : `${results} results`} below`,
      breaksBelow: (lines: number) => `Breaks ${lines === 1 ? '1 line' : `${lines} lines`} below`,
      /** After Insert, while any element it created is on the sheet; after Apply, while its lines are; and the button beside each. */
      inserted: 'Inserted',
      applied: 'Applied',
      showOnSheet: 'Show on sheet',
      /** The repair turn, in the list, while it runs (section 8, Proposals, The check). */
      fixing: (lines: number) => `Fixing ${lines === 1 ? '1 line' : `${lines} lines`} the engine refused…`,
    },
  },
  /** The plugin's own words in Obsidian (section 8, Language: In Obsidian; section 13, In a vault). */
  vault: {
    /** The command, the ribbon's tooltip and the folder menu's item (section 7, A sheet in a vault). */
    newSheet: 'New sheet',
    /** The commands that act on the active sheet tab (section 8, Inside an Obsidian tab). */
    addMath: 'Add math',
    toggleMathSettings: 'Toggle Math settings',
    openMathGuide: 'Open Math guide',
    /** In Print…'s place from 0.14.0, on every device (section 11a). */
    export: 'Export…',
    /** A new sheet's name, before its number and extension: `Untitled`, `Untitled 1`… */
    untitled: 'Untitled',
    /** A busy tab's own version after an outside change, without extension; `stamp` is `YYYY-MM-DD HHmm`. */
    conflictCopy: (name: string, stamp: string) => `${name} (conflict ${stamp})`,
    /** Notices. Names as given; `reason` is Obsidian's, as it arrives. */
    conflict: (sheet: string, copy: string) => `${sheet} changed elsewhere. Your version was saved beside it as ${copy}.`,
    writeFailed: (file: string, reason: string) => `Couldn't save ${file}: ${reason}. Your work is still open.`,
    createFailed: (file: string, reason: string) => `Couldn't create ${file}: ${reason}.`,
    noLookbehind: 'Excalimathpad needs iOS 16.4 or later.',
    /** The vault image picker's field. */
    pickImage: 'Pick an image from the vault to place on the sheet',
    /** Print…'s notice: the paper to choose in the system's dialog. */
    paper: (size: string, orientation: string) => `Choose ${size}, ${orientation} in the print dialog.`,
    /** The stored Page setting's words, as the paper notice names them. */
    paperSize: { A4: 'A4', Letter: 'Letter' },
    orientation: { portrait: 'portrait', landscape: 'landscape' },
  },
}

/** The files that go with a message, for "Goes with your message": how many, and their size together. */
export interface FilesGoing {
  count: number
  size: number
}

const filesEn = ({ count, size }: FilesGoing) => `${count === 1 ? '1 file' : `${count} files`} (${fileSize(size, 'en')})`

/** The shape every text table has: the English table's keys, each word a string or a function of its arguments. */
export type Words = typeof en

/** A built-in formula entry's words (section 8a, An entry), in either table. */
export interface FormulaWords {
  name: string
  description: string
  /** A note on every input and result line, by the line's name. */
  notes: Readonly<Record<string, string>>
  assumptions: string
  keywords: readonly string[]
}
