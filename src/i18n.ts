export type Language = 'en' | 'zh';

export const translations = {
  en: {
    accessibility: {
      skipToContent: 'Skip to workspace'
    },
    auth: {
      shared: {
        back: 'Back',
        cancel: 'Cancel',
        working: 'Working…',
        show: 'Show',
        hide: 'Hide',
        or: 'or'
      },
      plan: {
        month: 'Monthly card',
        year: 'Annual card',
        lifetime: 'Lifetime'
      },
      nav: {
        signIn: 'Sign in',
        account: 'Account settings',
        buyCard: 'Buy card',
        signOut: 'Sign out',
        signOutError: 'Could not sign out. Check your connection and try again.',
        menu: 'Account'
      },
      code: {
        label: 'Activation code',
        hint: 'Not case sensitive, and you can paste the whole code at once.',
        group: 'Group {n} of 4',
        malformed: 'This activation code does not look right. Check the card again.',
        demoTitle: 'Development cards',
        demoHint: 'These redeem against the in-browser stand-in server, not a real one.'
      },
      activate: {
        eyebrow: 'Activate',
        title: 'Activate your account',
        description: 'Enter the 16-character code from the back of your card.',
        next: 'Continue',
        haveAccount: 'Already have an account? Sign in',
        noCode: 'No code? Register free',
        ready: 'Code {code} ready',
        accountTitle: 'Create your account',
        accountDescription: 'One more step, and the card is yours.',
        username: 'Username',
        usernameHint: '3 to 24 characters: letters, numbers and underscores.',
        usernameTaken: 'That username is taken.',
        usernameFree: 'Available',
        password: 'Password',
        passwordHint: 'At least 8 characters.',
        strengthWeak: 'Weak',
        strengthFair: 'Fair',
        strengthStrong: 'Strong',
        strengthLabel: 'Strength: {level}',
        email: 'Email (optional)',
        emailWarning: 'Without an email you will not be able to recover your password.',
        terms: 'I have read and accept the Terms of Service',
        submit: 'Create account and activate',
        successTitle: 'Activated',
        successUntil: '{plan} · valid until {date}',
        successLifetime: 'Lifetime · never expires',
        successUnlimited: 'Unlimited exports are unlocked.',
        successExport: 'Continue to export',
        successStart: 'Start using Hertls',
        successAccount: 'View account'
      },
      login: {
        title: 'Sign in to Hertls',
        exportNotice: 'Register an account and your first 3 exports are free.',
        identifier: 'Username or email',
        password: 'Password',
        forgot: 'Forgot password?',
        remember: 'Keep me signed in',
        submit: 'Sign in',
        noAccount: 'Register free (3 exports)',
        haveCode: 'I have an activation code',
        forgotSent: 'If that account has an email on file, a reset link is on its way.',
        registerTitle: 'Create your account',
        registerSubmit: 'Create account',
        registerSwitch: 'Already have an account? Sign in'
      },
      reset: {
        title: 'Set a new password',
        description: 'Choose a new password for your account.',
        submit: 'Save and sign in',
        done: 'Password changed. Sign in with the new one.',
        signsOut: 'Every signed-in device will be signed out.',
        backToLogin: 'Back to sign in'
      },
      account: {
        title: 'Account',
        freeTitle: 'Free plan',
        freeRemaining: '{n} free exports left',
        freeCta: 'Buy a card',
        buyCard: 'Buy card',
        paidUntil: 'Valid until {date}',
        paidDaysLeft: '{n} days left',
        renew: 'Renew',
        expiringTitle: 'Expires in {n} days',
        lifetimeTitle: 'Lifetime',
        adminBadge: 'Operator',
        lifetimeDescription: 'No expiry. Nothing to renew.',
        exhaustedTitle: 'Free exports used up',
        exhaustedDescription: 'Your work is still here and still editable. Activation unlocks exporting again.',
        expiredTitle: 'Your {plan} expired on {date}',
        expiredDescription: 'Your work is kept in full. Renew to export again.',
        expiredPlanless: 'Your entitlement expired on {date}',
        activateCta: 'Enter an activation code',
        profileTitle: 'Profile',
        username: 'Username',
        email: 'Email',
        emailMissing: 'Not set',
        emailWarning: 'Add an email so you can recover your password.',
        bindEmail: 'Add email',
        password: 'Password',
        changePassword: 'Change',
        devicesTitle: 'Signed-in devices',
        devicesCount: '{used} of {max} used',
        deviceCurrent: 'This device',
        deviceSignOut: 'Sign out',
        deviceSignOutOthers: 'Sign out all other devices',
        historyTitle: 'Redemptions',
        historyEmpty: 'No cards redeemed yet.',
        historyDays: '+{n} days',
        historyLifetime: 'Lifetime',
        dangerTitle: 'Danger zone',
        dangerDescription: 'Deleting the account releases the username and ends every session. Redeemed cards are not returned.',
        dangerDelete: 'Delete account',
        dangerConfirm: 'Type {username} to confirm',
        save: 'Save',
        passwordDialogTitle: 'Change password',
        passwordDialogNote: 'Changing it signs out every other device.',
        currentPassword: 'Current password',
        newPassword: 'New password',
        confirmPassword: 'Repeat new password',
        passwordMismatch: 'The two passwords do not match.',
        passwordSaved: 'Password changed. Other devices have been signed out.',
        emailDialogTitle: 'Add email',
        emailDialogTitleChange: 'Change email',
        emailDialogNote: 'This is the only way a lost password can be recovered.',
        emailAddress: 'Email address',
        confirmWithPassword: 'Confirm with your password',
        emailSaved: 'Email saved.',
        deleteDialogTitle: 'Delete this account?',
        deleteDialogBody: 'Every session ends and the username is released. Redeemed cards are not returned and cannot be redeemed again.',
        deleted: 'Account deleted.'
      },
      admin: {
        title: 'Super Admin',
        eyebrow: 'Admin system',
        description: 'Operate permissions, activation cards, and payment channels from one private console.',
        navEntry: 'Admin console',
        systemLabel: 'Admin system',
        operatorLabel: 'Operator session',
        metricsLabel: 'Admin metrics',
        metricRole: 'Current role',
        metricCards: 'Cards minted',
        metricRedeemed: 'Redeemed',
        metricChannels: 'Payment channels',
        permissionsTitle: 'Permissions',
        permissionsDescription: 'Grant or remove super admin access with the bootstrap token. Card entitlements stay separate from admin access.',
        username: 'Username',
        role: 'Role',
        roleAdmin: 'Super admin',
        roleUser: 'Standard user',
        adminToken: 'Bootstrap admin token',
        adminTokenHint: 'Required for role changes so a logged-in admin cannot demote the last operator or themselves.',
        roleSubmit: 'Update permission',
        roleSaved: '{username} is now {role}.',
        mintTitle: 'Mint a batch',
        plan: 'Card type',
        quantity: 'How many',
        origin: 'Activation link origin',
        originHint: 'Where the QR code points. It must be the address people actually open.',
        channel: 'Channel (optional)',
        note: 'Note (optional)',
        redeemableUntil: 'Redeemable until (optional)',
        redeemableHint: 'A deadline for redeeming the card, separate from what it then grants.',
        submit: 'Mint and download CSV',
        minted: 'Minted {count} cards in batch {batch}.',
        download: 'Download CSV again',
        onceWarning: 'These codes exist here and in that CSV, and nowhere else. The server keeps only a hash — no one can read them back, including you.',
        lookupTitle: 'Look up a card',
        lookupSubmit: 'Look up',
        delete: 'Delete',
        deleteDialogTitle: 'Delete this unused card?',
        deleteConfirm: 'Delete this unused card permanently? It cannot be recovered or redeemed afterward.',
        deleted: 'Card deleted.',
        revoke: 'Revoke',
        revokeDialogTitle: 'Revoke this card?',
        revokeConfirm: 'Revoke this card? It can no longer be redeemed. Entitlements already granted by it are not withdrawn.',
        revoked: 'Revoked.',
        statusLabel: 'Status',
        usedLabel: 'Redeemed',
        redeemedAt: 'Redeemed at',
        accountLabel: 'Account',
        createdAt: 'Minted',
        unused: 'Unused',
        notFound: 'No card with that code.',
        batchesTitle: 'Batches',
        batchesEmpty: 'No batches yet.',
        batchProgress: '{redeemed} of {minted} redeemed',
        batchRevoked: '{n} revoked',
        print: 'Print sheet',
        paymentTitle: 'Payment system',
        paymentDescription: 'Enable only provider channels that are configured and ready to create payments.',
        paymentSwitches: 'V1 routing switches',
        paymentEmpty: 'No payment channels found. Run the latest D1 migrations.',
        paymentConfigured: 'Configured',
        paymentNeedsSetup: 'Needs provider setup',
        paymentToggle: 'Toggle {channel}',
        paymentEnabled: '{channel} enabled.',
        paymentDisabled: '{channel} disabled.',
        mockNotice: 'The app is running against the in-browser stand-in, which has no card database. Start the account server and run with VITE_AUTH=live.'
      },
      gate: {
        signedOut: 'Sign in to export. Registering gives you 3 free exports.',
        freeRemaining: '{n} free exports left',
        lastFree: 'This is your last free export.',
        lockedButton: 'Activate to export',
        lockedFree: 'You have used all 3 free exports.',
        lockedExpired: 'Your entitlement expired on {date}.',
        spentTitle: 'That was your last free export',
        spentBody: 'Your bundle is downloading. To keep exporting, activate a card: monthly, annual or lifetime.',
        spentCta: 'See activation',
        spentDismiss: 'Not now'
      },
      banner: {
        expiring: 'Your {plan} expires in {n} days.',
        expiringCta: 'Renew',
        dismiss: 'Dismiss'
      },
      errors: {
        notFound: 'This activation code is not valid.',
        alreadyRedeemed: 'This activation code has already been used. If it was you, sign in instead.',
        windowExpired: 'This activation code has expired.',
        alreadyLifetime: 'You already have Lifetime. This code was not used up, so you can pass it on.',
        rateLimited: 'Too many attempts. Try again in {minutes} minutes.',
        badCredentials: 'That username or password is not correct.',
        usernameTaken: 'That username is taken.',
        emailTaken: 'That email is already in use on another account.',
        weakPassword: 'Use at least 8 characters.',
        malformedLibrary: 'That token library could not be read. Reload the page and try again.',
        paymentMethodDisabled: 'This payment method is currently unavailable.',
        paymentProviderNotConfigured: 'This payment provider still needs setup before it can accept payments.',
        paymentPriceInvalid: 'This price is not available.',
        resetInvalid: 'This link has already been used. If you just set a new password, sign in with it — otherwise ask for a new link.',
        network: 'Could not reach the server. Check your connection and try again.'
      }
    },
    language: {
      label: 'Language',
      english: 'EN',
      chinese: '中文'
    },
    sidebar: {
      title: 'Hertls',
      description: 'Create your Figma design system in minutes.',
      nav: {
        create: 'Create',
        preview: 'Preview',
        download: 'Download'
      }
    },
    landing: {
      navLabel: 'Get started',
      headingLead: 'Create your',
      headingAccent: 'Figma',
      headingTrail: 'system',
      description: 'Set your brand essentials. Hertls will generate the rest automatically.',
      login: 'Login',
      create: 'Create',
      createHint: 'Start from a brand color and let Hertls generate the system.',
      import: 'Import',
      importHint: 'Bring back a Bundle you exported from Figma.',
      importAlternative: 'Nothing to import yet?',
      seo: {
        locale: 'en',
        eyebrow: 'Figma design system token studio',
        title: 'Hertls — Figma Design System Token Studio',
        pageTitle: 'Figma Design System Token Studio | Hertls',
        noIndexTitle: 'Hertls app',
        description:
          'Hertls is a browser-based Figma design system token studio for generating, validating, previewing and exporting Variables, Styles, bindings, component tokens and icons.',
        pageDescription:
          'Learn how Hertls generates, validates and exports Figma Variables, Styles, bindings, component tokens and icon libraries from one design system workflow.',
        noIndexDescription: 'Hertls workspace and account page.',
        lead: 'Turn Figma design system tokens into a repeatable workflow.',
        features: [
          {
            title: 'Generate Figma Variables',
            description: 'Start with a brand color and derive theme, scale, semantic, brand and component tokens from one source of truth.'
          },
          {
            title: 'Validate before import',
            description: 'Check aliases, modes, scopes, Web Code Syntax, contrast and Style bindings before anything reaches Figma.'
          },
          {
            title: 'Export a complete library',
            description: 'Download a Figma import bundle, portable tokens, Styles, Bindings, components and icon library assets.'
          }
        ],
        workflowTitle: 'From brand input to Figma library',
        workflowDescription: 'Hertls connects the authoring, quality check and import steps that are usually split across design and engineering tools.',
        workflow: [
          { title: 'Set the foundation', description: 'Choose a brand color, typeface and optional icon set.' },
          { title: 'Shape the token system', description: 'Tune Variables, Styles and component roles in the generated library.' },
          { title: 'Review the spec', description: 'Resolve structural, aliasing, contrast and binding issues.' },
          { title: 'Export and import', description: 'Download the bundle and run the Hertls plugin in Figma Desktop.' }
        ],
        faqTitle: 'Figma design system token FAQ',
        faq: [
          {
            question: 'What does Hertls generate for Figma?',
            answer: 'Hertls generates Figma Variables, right-panel Styles, Style-to-Variable bindings, component tokens and optional icon library assets from one token library.'
          },
          {
            question: 'Can Hertls check a design system before importing it?',
            answer: 'Yes. Spec Gate checks collection structure, modes, aliases, scopes, Web Code Syntax, color contrast and binding references before export.'
          },
          {
            question: 'How does Hertls put tokens into Figma?',
            answer: 'Export a Figma import bundle from the browser, then run the local Hertls Design Import plugin in Figma Desktop. The plugin creates or updates the resources in order.'
          }
        ]
      }
    },
    create: {
      eyebrow: 'Create',
      title: 'Create your Figma system',
      description: 'Set your brand essentials. Hertls will generate the rest automatically.',
      brand: 'Brand',
      brandTitle: 'Build Your Brand Palette',
      brandSubtitle: 'Choose a primary color. Hertls will take care of the rest.',
      brandDescription: 'Start with one primary color. Your palette and semantic colors update automatically.',
      palette: 'Generated palette',
      typography: 'Typography',
      typographyDescription: 'Choose the typeface your system will use.',
      icons: 'Icons',
      iconsDescription: 'Optional. Add an icon library for Figma components and code tokens.',
      advanced: 'Advanced settings',
      advancedDescription: 'Token editors, styles, bindings and developer details.',
      next: 'Next',
      continue: 'Continue to Preview',
      colorLabel: 'Brand color',
      invalidColor: 'Enter a valid HEX color such as #381E72.',
      importTitle: 'Bring back a Figma Bundle',
      importDescription: 'Drop the files exported from Figma to preview the real system and compare it with the current draft.',
      importButton: 'Choose Bundle files',
      importReplace: 'Use imported system',
      importedLabel: 'Imported reference',
      importedFiles: '{count} files',
      importError: 'This Bundle could not be read. Check that manifest.json and the JSON collection files are included.',
      importReady: 'Bundle parsed. Preview is now using the imported tokens.',
      importKeepCurrent: 'Keep current draft',
      importElsewhere: 'Already have a Bundle from Figma?'
    },
    bundle: {
      variables: 'variables',
      styles: 'styles',
      bindings: 'bindings',
      components: 'component sets',
      iconSets: 'icon sets',
      primary: 'primary',
      font: 'font',
      imported: 'Imported Figma Bundle',
      current: 'Current draft',
      changed: 'changed',
      same: 'same',
      sourceImported: 'Previewing imported Figma tokens',
      sourceCurrent: 'Previewing current draft tokens'
    },
    overview: {
      eyebrow: 'Brand',
      title: 'Start with your brand colour',
      description: 'Generate the system, then fine-tune only what needs adjustment.',
      health: {
        ready: 'Ready to export',
        blocked: '{count} blocking problems — export disabled',
        warnings: '{count} warnings',
        unsynced: '{count} unsynced changes'
      },
      restored: 'Restored your library from {when}. Every change is saved in this browser.',
      reset: 'Reset to demo library',
      status: {
        demo: 'This is the demo library — explore freely.',
        customized: 'This library has been customized.'
      },
      confirmReset: 'Reset to the demo library? Your current changes will be lost.',
      justReset: 'Reset. Start exploring from the brand colour above.'
    },
    sections: {
      system: {
        eyebrow: 'System',
        title: 'Build the token system',
        description: 'Work in order: Variables, Styles, then Bindings.',
        navLabel: 'System modules'
      },
      check: {
        eyebrow: 'Check',
        title: 'Review what needs attention',
        description: 'Fix blockers first, then review warnings before export.'
      },
      export: {
        eyebrow: 'Export',
        title: 'Preview and export',
        description: 'Download the main bundle first. Developer payloads stay available as advanced tools.'
      }
    },
    stepBar: {
      label: 'Progress',
      status: {
        notStarted: 'Upcoming',
        inProgress: 'Current',
        visited: 'Completed',
        done: 'Completed'
      }
    },
    healthBar: {
      label: 'Library health',
      error: '{count} error',
      errors: '{count} errors',
      warning: '{count} warning',
      warnings: '{count} warnings',
      unsyncedOne: '{count} unsynced item',
      unsynced: '{count} unsynced items',
      exportReady: 'Ready for Figma',
      exportBlockedOne: 'Fix {count} issue before downloading',
      exportBlocked: 'Fix {count} issues before downloading',
      openMessages: 'Open messages',
      messagesTitle: 'Messages',
      allClear: 'All clear — no open issues.',
      moreCount: '+{count} more',
      openSpecGate: 'Open Spec Gate',
      unsyncedAction: 'Review unsynced panels'
    },
    disclosure: {
      roles: 'roles',
      tokens: 'tokens',
      products: 'products',
      variables: 'variables',
      styles: 'styles',
      bindings: 'bindings',
      passing: 'passing',
      showPassing: 'Passing checks',
      colourScales: 'Numeric scales',
      roleTable: 'Role table',
      coverage: 'Component coverage',
      collections: 'Collections in this library',
      developerPayloads: 'Developer payloads',
      advanced: 'Advanced',
      needsAttention: 'need attention',
      clear: 'all clear'
    },
    tokenFilters: {
      searchPlaceholder: 'Search token or alias',
      category: 'Category',
      allCategories: 'All categories',
      modifiedOnly: 'Modified only',
      issuesOnly: 'Issues only',
      clear: 'Clear filters',
      results: 'tokens',
      modified: 'Modified',
      issue: 'Issue',
      emptyTitle: 'No matching tokens',
      emptyDescription: 'Clear a filter or try a broader search.'
    },
    variables: {
      fontFamily: {
        title: 'Global typeface',
        label: 'Font',
        nameLabel: 'Family name',
        custom: 'Other — type a name',
        groups: {
          ui: 'Interface sans — Latin',
          cjk: 'Chinese, Japanese, Korean'
        },
        description:
          'One typeface for the system. The name becomes a Figma STRING variable scoped to FONT_FAMILY, and every text style binds its font family to it — so changing the font is one edit, not six.',
        preview: 'The quick brown fox jumps over the lazy dog. 0123456789',
        note: 'Every listed family is a Google Font, so Figma has it without an upload, and every one is OFL or Apache 2.0 — free to ship commercially. For anything else, type the family name exactly as Figma spells it: a near miss resolves to nothing and the import says so only as a warning.'
      },
      iconLibrary: {
        title: 'Icon sets',
        weightLabel: 'Weight',
        defaultBadge: 'default',
        description:
          'Tick as many icon sets as the system uses, or none at all. Both ship as icon fonts, so each choice is a font family — a Figma STRING variable scoped to FONT_FAMILY. The first set ticked is what icon-family/default resolves to.',
        previewLabel: 'sample icons',
        countLabel: 'icons',
        note: 'Phosphor registers a separate family per weight, so the weight is part of the family name. Ticking a set here creates its token; whether Figma also gets a page of icon components is a switch in the import dialog. The page draws vectors, so no font install is needed.',
        emptyNote: 'No icon set chosen, so the library carries no icon token. Both sets still travel in every export, so you can build the "Icons Library" page from the import dialog anyway, and adopt a set here later.'
      },
      title: 'Variables',
      description: 'Build the system in five focused workspaces.',
      collectionCount: 'collections',
      workspace: {
        navLabel: 'Variable workspaces',
        foundation: 'Foundation',
        foundationMeta: 'Theme + Scale',
        semantic: 'Semantic',
        semanticMeta: 'Roles + density',
        brand: 'Brand',
        brandMeta: 'Product modes',
        component: 'Component',
        componentMeta: 'Internal aliases',
        inspect: 'Inspect',
        inspectMeta: 'Coverage + collections'
      },
      policy: {
        sourceOfTruth: 'Source of truth',
        scopesRequired: 'Scopes required',
        codeSyntaxRequired: 'Web Code Syntax required'
      },
      diagram: {
        ariaLabel: 'Variable layer architecture: Theme, Scale, Semantic, Brand, Component',
        notCreated: 'Not created yet',
        aliasHint: 'Semantic, Brand and Component each alias back to an earlier layer — never forward.'
      },
      table: {
        variable: 'Variable',
        type: 'Type',
        scopes: 'Scopes',
        webSyntax: 'Web syntax',
        modeValues: 'Mode values',
        none: 'none',
        hidden: 'hidden from publishing',
        publishable: 'publishable'
      },
      ramp: {
        title: 'UI system color ramp generator',
        description: 'Generate a consistent OKLCH colour system from a few deliberate colour roles.',
        primitiveName: 'Figma variable group',
        baseColor: 'Base colour — Hex or OKLCH',
        asOklch: 'Show as OKLCH',
        asHex: 'Show as Hex',
        outOfGamut: 'chroma reduced to fit sRGB',
        themes: 'Light row above, Dark row below — the two scales share every step meaning',
        showDetail: 'Show the full 12-step ramps',
        generate: {
          title: 'Generate the system from one brand colour',
          description: 'Enter the primary colour. Neutral, status and chart colours are derived automatically and remain editable.',
          modes: {
            generated: 'Generate from primary',
            manual: 'Advanced manual setup'
          },
          primaryLabel: 'Primary brand colour — Hex or OKLCH',
          strategyLabel: 'Strategy',
          strategyHint: 'Strategy changes derived colours only. The primary stays unchanged.',
          strategies: {
            conservative: 'Conservative',
            balanced: 'Balanced',
            expressive: 'Expressive'
          },
          action: 'Generate system',
          generated: 'Generated',
          preview: 'Generated seed preview',
          collision:
            'These roles came out the same colour: {pairs}. A status hue is its meaning and cannot be moved to dodge the brand, and the brand is not this tool\'s to change — so set one of them by hand below.',
          chartNote: 'Use labels, shapes or patterns as a second channel in charts.',
          overwriteNote: 'Generate updates every derived role. Manual edits stay untouched until you press Generate again.',
          achromatic:
            'This brand colour has no usable hue — at that chroma the angle is rounding noise. The primary is kept exactly as typed; everything derived from it falls back to a violet.'
        },
        onColor: 'Measured on-colour',
        alphaRamp: 'Neutral alpha — shadows and scrims',
        against: {
          white: 'white text',
          ink: 'ink text'
        },
        semanticTargets: 'Semantic targets',
        priority: {
          core: 'Core',
          conditional: 'Conditional',
          optional: 'Optional'
        },
        copyJson: 'Copy JSON',
        copied: 'Copied',
        invalidBase: 'Use a 3 or 6 digit Hex colour, or CSS oklch() — for example oklch(72% 0.15 232).',
        baseStep: 'base',
        roles: {
          neutral: 'Neutral',
          primary: 'Primary',
          success: 'Success',
          warning: 'Warning',
          danger: 'Danger',
          info: 'Info',
          accent: 'Accent',
          secondary: 'Secondary brand',
          chart: 'Chart series'
        },
        chartSeries: 'Chart series {n}',
        roleUsage: {
          neutral: 'Foundation for surfaces, text, icons, borders, overlays, disabled states',
          primary: 'Brand-driving action color for main CTAs, links, selected states, focus rings',
          success: 'Use when success states appear often enough to need consistent backgrounds, text, and borders',
          warning: 'Use when attention, pending, or risk states are frequent product language',
          danger: 'Use for destructive actions, errors, validation failures, and critical status',
          info: 'Use for neutral notices, tips, help states, and informational banners',
          accent: 'Use for product moments that should not compete with primary actions',
          secondary: 'Use only when the brand has a true second hue; otherwise map secondary actions to neutral or primary tints',
          chart: 'Use for dashboards and data visualization; expand into multiple chart ramps only when needed'
        }
      },
      primitives: {
        eyebrow: 'Primitive setup',
        title: 'Theme and Scale: the values everything else aliases',
        description: 'Colour scales become Theme (with the Light/Dark switch); numeric scales become Scale (no modes).',
        syncToPrimitives: 'Sync Theme and Scale',
        syncBlocked: 'Fix the base Hex for {roles} first — an unparseable colour would drop its whole ramp and strand every semantic alias pointing at it.',
        synced: 'Synced',
        colourLivesInBrand: 'The {count} colour ramps generated on the Brand step are included in this sync — edit them there.',
        valueStep: 'Number, spacing and type scales',
        fontStep: 'Typeface',
        iconStep: 'Icon set',
        valuesTitle: 'Primitive value editor',
        valuesDescription:
          'Edit compact presets for spacing, sizes, radius, border width, typography, opacity and elevation. These become single-mode Value variables.',
        groups: {
          space: 'Spacing',
          size: 'Size',
          radius: 'Radius',
          border: 'Border width',
          fontSize: 'Font size',
          lineHeight: 'Line height',
          opacity: 'Opacity',
          blur: 'Blur radius',
          elevation: 'Elevation'
        },
        groupDescriptions: {
          space: 'Base 4px spacing scale for gap and padding aliases.',
          size: 'Reusable control and icon dimensions.',
          radius: 'Corner radius primitives for components and surfaces.',
          border: 'Stroke widths for dividers, default borders, emphasis and focus rings.',
          fontSize: 'Text size primitives still referenced by text styles.',
          lineHeight: 'Line-height values paired with each font-size token.',
          opacity: 'Ten-step alpha ramp. States and scrims pick a step in Semantic.',
          blur: 'Shadow blur radii, in pixels, that effect styles bind to.',
          elevation: 'Numeric elevation levels for effect mapping.'
        }
      },
      semantic: {
        eyebrow: 'Semantic setup',
        title: 'Semantic: the roles a designer binds to',
        description: 'Each role aliases one step name; the Light/Dark switch on Theme resolves it.',
        syncToSemantic: 'Sync to Semantic',
        synced: 'Synced',
        token: 'Semantic token',
        target: 'Aliased step',
        scopes: 'Scopes',
        coverageTitle: 'Component coverage check',
        coverageDescription:
          'Uses common Ant Design component families as a practical checklist. Missing tokens should be added to Semantic only when shared by multiple components.',
        covered: 'Covered',
        missing: 'missing',
        coverageGroups: {
          general: 'General',
          layout: 'Layout',
          navigation: 'Navigation',
          dataEntry: 'Data Entry',
          dataDisplay: 'Data Display',
          feedback: 'Feedback',
          other: 'Other'
        },
        coverageDimensions: {
          color: 'Color roles',
          state: 'Interaction states',
          layout: 'Spacing, size and type (Scale)'
        },
        unusedTitle: 'Unreferenced tokens',
        unusedDescription:
          'Reverse check: roles that no component family claims. Either map one to a family or drop it from the collection.',
        allReferenced: 'All referenced',
        unreferenced: 'unreferenced'
      },
      spacing: {
        eyebrow: 'Numeric roles',
        title: 'Density-aware spacing, size and type',
        description: 'Default aliases Scale; Compact and Comfortable override it — that is what the density switch moves between.',
        syncToSpacing: 'Sync numeric roles',
        synced: 'Synced',
        token: 'Numeric role',
        modes: {
          default: 'Default (alias)',
          compact: 'Compact',
          comfortable: 'Comfortable'
        }
      },
      brand: {
        eyebrow: 'Brand setup',
        title: 'Create the optional Brand overlay',
        description: 'Each product is one mode, picking the hue ramp its brand tokens resolve against.',
        syncToBrand: 'Sync to Brand',
        synced: 'Synced',
        token: 'Brand token',
        productName: 'Product name',
        productPlaceholder: 'Product',
        productRamp: 'Brand hue',
        addProduct: 'Add product',
        removeProduct: 'Remove',
        syncBlocked: 'Give every product a distinct name before syncing — the name becomes the Figma mode.'
      },
      component: {
        eyebrow: 'Component setup',
        title: 'Create component-internal tokens',
        description: 'The only layer components bind to. Every token aliases Semantic or Brand.',
        syncToComponent: 'Sync to Component',
        synced: 'Synced',
        token: 'Component token',
        source: 'Source collection',
        target: 'Aliased token'
      }
    },
    styles: {
      title: 'Styles',
      description: 'Generate Figma Paint, Text, Effect and Grid styles.',
      count: 'styles',
      show: 'Browse styles',
      paint: 'Paint Styles',
      text: 'Text Styles',
      effect: 'Effect Styles',
      grid: 'Grid Styles',
      browser: {
        searchPlaceholder: 'Search style name or value',
        category: 'Type',
        allCategories: 'All types',
        modifiedOnly: 'Bound only',
        issuesOnly: 'Issues only',
        clear: 'Clear filters',
        results: 'styles',
        modified: 'Bound',
        issue: 'Issue',
        emptyTitle: 'No matching styles',
        emptyDescription: 'Clear a filter or try a broader search.',
        bindingCount: '{count} bindings',
        gridUnbound: 'No binding API'
      },
      setup: {
        eyebrow: 'Styles setup',
        title: 'Styles are derived from the roles, not listed by hand',
        description: 'Paint, Text and Effect styles are generated from the roles, so the picker never drifts from them.',
        sync: 'Sync Styles and Bindings',
        synced: 'Synced',
        counts: '{paint} paint · {text} text · {effect} effect · {bindings} bindings',
        roleCount: '{count} roles',
        gridNote:
          'Grid styles are left alone: Figma exposes no binding API for them, so there is nothing to derive and the Spec Gate keeps their values in step with Spacing instead.'
      }
    },
    bindings: {
      title: 'Bindings',
      description: 'Connect Styles to Variables.',
      count: 'bindings',
      show: 'Browse bindings',
      browser: {
        searchPlaceholder: 'Search style, property or variable',
        category: 'Style type',
        allCategories: 'All types',
        modifiedOnly: 'Missing only',
        issuesOnly: 'Issues only',
        clear: 'Clear filters',
        results: 'bindings',
        modified: 'Missing',
        issue: 'Issue',
        missing: 'Missing',
        valid: 'Valid',
        emptyTitle: 'No matching bindings',
        emptyDescription: 'Clear a filter or try a broader search.'
      },
      table: {
        style: 'Style',
        property: 'Property',
        variable: 'Variable',
        note: 'Note'
      },
      details: {
        eyebrow: 'Binding details',
        emptyTitle: 'Select a binding',
        emptyDescription: 'Choose a row to inspect its target and note.'
      }
    },
    importExport: {
      title: 'Your Figma system is ready.',
      description: 'Download the bundle, then import it with the Hertls Design Import plugin.',
      navLabel: 'Export sections',
      nav: { deliverables: 'Deliverables', preview: 'Live preview', developer: 'Developer' },
      beforeExport: 'Before export',
      primary: 'Primary',
      reviewCheck: 'Open Check',
      readiness: {
        blocked: { title: 'Export blocked', description: 'Fix blockers before downloading the Figma bundle.' },
        attention: { title: 'Ready with open checks', description: 'The bundle can export, but warnings or manual reviews remain.' },
        ready: { title: 'Ready to export', description: 'No blockers, warnings, or manual reviews are open.' }
      },
      actions: {
        figmaDtcg: 'Download Figma import bundle',
        iconsOnly: 'Download icons only',
        portableTokens: 'Download portable tokens'
      },
      actionDescriptions: {
        figmaDtcg: 'Variables, Styles, Bindings, components, and icons for the Figma import plugin.',
        portableTokens: 'A portable JSON snapshot for systems outside the Figma plugin workflow.',
        iconsOnly: 'Export only the selected icon library without changing Variables or Styles.'
      },
      iconsHint: 'Icon components are created only if you enable them in the Figma import plugin.',
      advancedExports: 'Advanced exports',
      importTitle: 'How to import into Figma',
      pluginEyebrow: 'Figma desktop plugin',
      downloadPlugin: 'Download Hertls Design Import plugin',
      importSteps: [
        'Download the plugin below and unzip it.',
        'In Figma desktop, choose Plugins → Development → Import plugin from manifest, and pick the unzipped manifest.json.',
        'Download the bundle below and unzip it.',
        'Run the plugin, drop all the JSON files into the drop zone, then press Import.'
      ],
      back: 'Back',
      confirmWarnings: '{count} warnings are still open. Export the bundle anyway?',
      preparing: 'Preparing…',
      downloadError: 'Export could not be prepared. Please try again.'
    },
    preview: {
      title: 'Live preview',
      description: 'Confirm theme and density before you download.',
      themeLabel: 'Theme',
      theme: { split: 'Split', light: 'Light', dark: 'Dark' },
      cardTitle: 'Card title',
      cardBody: 'Body text sits on the raised surface, one step lighter than the page behind it.',
      cardLink: 'a link',
      inputPlaceholder: 'Input placeholder',
      badge: 'Success',
      primaryAction: 'Primary action',
      secondaryAction: 'Secondary',
      densityLabel: 'Density',
      density: {
        default: 'Default',
        compact: 'Compact',
        comfortable: 'Comfortable'
      },
      continue: 'Continue to Download'
    },
    payloads: {
      copy: 'Copy',
      copied: 'Copied',
      download: 'Download',
      variables: {
        title: 'Variables payload',
        description: 'Creates Figma Variables only. It does not create right-panel Styles.'
      },
      styles: {
        title: 'Styles payload',
        description: 'Creates right-panel Figma Styles only. It does not create Variables.'
      },
      bindings: {
        title: 'Bindings payload',
        description: 'Runs Style → Variable bindings only.'
      },
      createAll: {
        title: 'Create all payload',
        description: 'Creates Variables, creates Styles, then binds them in order.'
      },
      restDraft: {
        title: 'REST Variables draft',
        description: 'Draft payload for a backend route that calls the Figma REST Variables API.'
      }
    },
    validation: {
      title: 'Spec check',
      subtitle: 'Pre-export review',
      description: 'Fix blockers first. Review warnings before export.',
      summary: {
        errors: 'blockers',
        warnings: 'warnings',
        reviews: 'manual reviews',
        passes: 'passes'
      },
      severity: {
        error: 'Blocker',
        warning: 'Warning',
        review: 'Review',
        pass: 'Pass'
      },
      locate: 'Locate',
      filters: {
        attention: 'Needs attention',
        blockers: 'Blockers',
        warnings: 'Warnings',
        reviews: 'Review',
        passed: 'Passed',
        search: 'Search issues',
        searchPlaceholder: 'Search title or details',
        allSections: 'All sections',
        clear: 'Clear filters',
        results: '{shown} of {total}',
        noResults: 'No checks match the current filters.'
      },
      detail: {
        title: 'Issue detail',
        empty: 'Select an item to review its impact and suggested fix.',
        what: 'What needs attention',
        impact: 'Why it matters',
        fix: 'Suggested fix',
        manual: 'Manual review',
        manualHint: 'This item requires a visual or process review rather than an automatic locate target.',
        locate: 'Locate in system'
      },
      guidance: {
        architecture: {
          impact: 'Collection structure is the contract for every alias, import, mode switch, and downstream consumer.',
          fix: 'Restore the expected collection names, roles, publishing behavior, and deterministic order before continuing.'
        },
        naming: {
          impact: 'Stable naming keeps search, code generation, exports, and developer handoff predictable.',
          fix: 'Rename the affected token to the canonical lowercase slash structure without concrete implementation values.'
        },
        modes: {
          impact: 'Incorrect modes create extra switches, missing values, or inconsistent theme and density behavior in Figma.',
          fix: 'Align the collection to its intended mode axis and make sure every variable has an explicit value for every mode.'
        },
        aliasing: {
          impact: 'Broken or cross-layer aliases make updates stop propagating and can expose primitives directly to product UI.',
          fix: 'Point aliases to an existing variable in the allowed upstream layer and remove primitive-to-primitive dependencies.'
        },
        scoping: {
          impact: 'Loose scopes pollute Figma pickers, while missing Code Syntax weakens developer handoff.',
          fix: 'Set explicit Figma scopes and add the required Web Code Syntax for consumable color and spacing tokens.'
        },
        color: {
          impact: 'Color defects can reduce legibility, break dark mode, or make interactive states hard to distinguish.',
          fix: 'Adjust the relevant ramp step or semantic pairing, then verify contrast and state separation in both themes.'
        },
        usage: {
          impact: 'Component and Style consumers should depend on semantic contracts so system changes propagate safely.',
          fix: 'Move the consumer to the supported Semantic or Component token, then sync the affected Style or binding.'
        },
        publishing: {
          impact: 'Publishing without a clean change contract can break consumers even when the local file looks correct.',
          fix: 'Resolve blockers, complete manual reviews, and prepare publish notes and versioning before release.'
        }
      }
    }
  },
  zh: {
    accessibility: {
      skipToContent: '跳到工作区'
    },
    auth: {
      shared: {
        back: '返回',
        cancel: '取消',
        working: '处理中…',
        show: '显示',
        hide: '隐藏',
        or: '或'
      },
      plan: {
        month: '月卡',
        year: '年卡',
        lifetime: '永久版'
      },
      nav: {
        signIn: '登录',
        account: '账号设置',
        buyCard: '购买卡',
        signOut: '退出登录',
        signOutError: '退出登录失败，请检查网络后重试。',
        menu: '账号'
      },
      code: {
        label: '激活码',
        hint: '不区分大小写，可以直接粘贴整串。',
        group: '第 {n} 段，共 4 段',
        malformed: '这个激活码格式不对，请再核对一下卡片。',
        demoTitle: '开发用激活码',
        demoHint: '它们兑换的是浏览器内的模拟服务端，不是真实服务端。'
      },
      activate: {
        eyebrow: '激活',
        title: '激活你的账号',
        description: '输入卡片背面的 16 位激活码。',
        next: '下一步',
        haveAccount: '已有账号？登录',
        noCode: '没有激活码？免费注册',
        ready: '激活码 {code} 已就绪',
        accountTitle: '创建你的账号',
        accountDescription: '还差一步，这张卡就归你了。',
        username: '用户名',
        usernameHint: '3 到 24 位：字母、数字和下划线。',
        usernameTaken: '这个用户名已被使用。',
        usernameFree: '可以使用',
        password: '密码',
        passwordHint: '至少 8 位。',
        strengthWeak: '弱',
        strengthFair: '中',
        strengthStrong: '强',
        strengthLabel: '强度：{level}',
        email: '邮箱（选填）',
        emailWarning: '不填邮箱将无法找回密码。',
        terms: '我已阅读并同意《服务条款》',
        submit: '创建账号并激活',
        successTitle: '激活成功',
        successUntil: '{plan} · 有效期至 {date}',
        successLifetime: '永久版 · 永不过期',
        successUnlimited: '无限次导出已解锁。',
        successExport: '继续导出',
        successStart: '开始使用 Hertls',
        successAccount: '查看账号'
      },
      login: {
        title: '登录 Hertls',
        exportNotice: '注册账号即可获得 3 次免费导出。',
        identifier: '用户名或邮箱',
        password: '密码',
        forgot: '忘记密码？',
        remember: '记住我',
        submit: '登录',
        noAccount: '免费注册（3 次导出）',
        haveCode: '我有激活码',
        forgotSent: '如果该账号绑定了邮箱，重置链接已经发出。',
        registerTitle: '创建你的账号',
        registerSubmit: '创建账号',
        registerSwitch: '已有账号？登录'
      },
      reset: {
        title: '设置新密码',
        description: '为你的账号设置一个新密码。',
        submit: '保存并登录',
        done: '密码已修改，请用新密码登录。',
        signsOut: '所有已登录的设备都会被退出。',
        backToLogin: '返回登录'
      },
      account: {
        title: '账号',
        freeTitle: '免费版',
        freeRemaining: '剩余 {n} 次免费导出',
        freeCta: '购买卡',
        buyCard: '购买卡',
        paidUntil: '有效期至 {date}',
        paidDaysLeft: '剩余 {n} 天',
        renew: '续期',
        expiringTitle: '{n} 天后到期',
        lifetimeTitle: '永久版',
        adminBadge: '超级管理员',
        lifetimeDescription: '没有到期时间，也没有需要续的东西。',
        exhaustedTitle: '免费额度已用完',
        exhaustedDescription: '你的作品都还在，也仍然可以编辑。激活后可以继续导出。',
        expiredTitle: '你的{plan}已于 {date} 到期',
        expiredDescription: '你的作品完整保留。续期后可以继续导出。',
        expiredPlanless: '你的权益已于 {date} 到期',
        activateCta: '输入激活码',
        profileTitle: '账号资料',
        username: '用户名',
        email: '邮箱',
        emailMissing: '未绑定',
        emailWarning: '绑定邮箱后才能找回密码。',
        bindEmail: '绑定邮箱',
        password: '密码',
        changePassword: '修改',
        devicesTitle: '登录设备',
        devicesCount: '{used} / {max} 已使用',
        deviceCurrent: '当前设备',
        deviceSignOut: '退出',
        deviceSignOutOthers: '退出其他所有设备',
        historyTitle: '兑换记录',
        historyEmpty: '还没有兑换过激活码。',
        historyDays: '+{n} 天',
        historyLifetime: '永久',
        dangerTitle: '危险区域',
        dangerDescription: '注销账号会释放用户名并结束所有会话。已兑换的激活码不会退回。',
        dangerDelete: '注销账号',
        dangerConfirm: '输入 {username} 以确认',
        save: '保存',
        passwordDialogTitle: '修改密码',
        passwordDialogNote: '修改后，其他所有设备都会被退出登录。',
        currentPassword: '当前密码',
        newPassword: '新密码',
        confirmPassword: '再次输入新密码',
        passwordMismatch: '两次输入的密码不一致。',
        passwordSaved: '密码已修改，其他设备已退出登录。',
        emailDialogTitle: '绑定邮箱',
        emailDialogTitleChange: '修改邮箱',
        emailDialogNote: '这是密码丢失后唯一的找回方式。',
        emailAddress: '邮箱地址',
        confirmWithPassword: '用密码确认',
        emailSaved: '邮箱已保存。',
        deleteDialogTitle: '确认注销这个账号？',
        deleteDialogBody: '所有会话都会结束，用户名会被释放。已兑换的激活码不会退回，也无法再次兑换。',
        deleted: '账号已注销。'
      },
      admin: {
        title: '超级管理员',
        eyebrow: '后台管理系统',
        description: '集中管理权限、激活卡和支付通道，不进入前台创建与导出流程。',
        navEntry: '后台管理',
        systemLabel: '后台管理系统',
        operatorLabel: '管理员会话',
        metricsLabel: '管理指标',
        metricRole: '当前权限',
        metricCards: '已发卡',
        metricRedeemed: '已核销',
        metricChannels: '支付通道',
        permissionsTitle: '权限管理',
        permissionsDescription: '使用 bootstrap token 授予或收回超级管理员权限。卡片权益和管理权限彼此独立。',
        username: '用户名',
        role: '权限',
        roleAdmin: '超级管理员',
        roleUser: '普通用户',
        adminToken: 'Bootstrap 管理令牌',
        adminTokenHint: '角色变更必须使用令牌，避免已登录管理员误降级最后一个管理员或自己。',
        roleSubmit: '更新权限',
        roleSaved: '{username} 已更新为 {role}。',
        mintTitle: '生成一批卡',
        plan: '卡种',
        quantity: '数量',
        origin: '激活链接地址',
        originHint: '二维码指向的地址，必须是用户真正会打开的那个。',
        channel: '渠道（选填）',
        note: '备注（选填）',
        redeemableUntil: '兑换截止（选填）',
        redeemableHint: '这张卡最晚什么时候能被兑换，和它兑换后给多久是两回事。',
        submit: '生成并下载 CSV',
        minted: '已生成 {count} 张卡，批次 {batch}。',
        download: '再次下载 CSV',
        onceWarning: '这些码只存在于这里和那份 CSV 里。服务端只保存哈希，没有人能把它们读回来，包括你。',
        lookupTitle: '查一张卡',
        lookupSubmit: '查询',
        delete: '删除',
        deleteDialogTitle: '确认删除这张未核销卡？',
        deleteConfirm: '永久删除这张未核销卡？删除后无法恢复，也不能再兑换。',
        deleted: '卡片已删除。',
        revoke: '吊销',
        revokeDialogTitle: '确认吊销这张卡？',
        revokeConfirm: '吊销这张卡？它将无法再被兑换。已经由它发放出去的权益不会被收回。',
        revoked: '已吊销。',
        statusLabel: '状态',
        usedLabel: '已兑换',
        redeemedAt: '兑换时间',
        accountLabel: '账号',
        createdAt: '生成时间',
        unused: '未使用',
        notFound: '没有这个码对应的卡。',
        batchesTitle: '批次',
        batchesEmpty: '还没有任何批次。',
        batchProgress: '已核销 {redeemed} / {minted}',
        batchRevoked: '{n} 张已吊销',
        print: '打印卡面',
        paymentTitle: '支付体系',
        paymentDescription: '只开启已经配置完成、可以创建支付订单的服务商通道。',
        paymentSwitches: 'V1 路由开关',
        paymentEmpty: '没有找到支付通道。请先执行最新 D1 migration。',
        paymentConfigured: '已配置',
        paymentNeedsSetup: '待配置服务商',
        paymentToggle: '切换 {channel}',
        paymentEnabled: '{channel} 已启用。',
        paymentDisabled: '{channel} 已停用。',
        mockNotice: '当前跑的是浏览器内的模拟服务端，没有卡片数据库。请启动账号服务，并用 VITE_AUTH=live 运行。'
      },
      gate: {
        signedOut: '导出需要登录。注册即可获得 3 次免费导出。',
        freeRemaining: '剩余 {n} 次免费导出',
        lastFree: '这是你最后一次免费导出。',
        lockedButton: '激活后导出',
        lockedFree: '3 次免费导出已经用完。',
        lockedExpired: '你的权益已于 {date} 到期。',
        spentTitle: '这是你最后一次免费导出',
        spentBody: 'Bundle 正在下载。想继续导出，可以激活一张卡：月卡、年卡或永久卡。',
        spentCta: '查看激活',
        spentDismiss: '暂不'
      },
      banner: {
        expiring: '你的{plan}将在 {n} 天后到期。',
        expiringCta: '续期',
        dismiss: '关闭'
      },
      errors: {
        notFound: '这个激活码无效。',
        alreadyRedeemed: '这个激活码已被使用。如果是你本人使用的，请直接登录。',
        windowExpired: '这个激活码已过期。',
        alreadyLifetime: '你已经是永久版。这个码没有被消耗，可以留着送人。',
        rateLimited: '尝试次数过多，请 {minutes} 分钟后再试。',
        badCredentials: '用户名或密码不正确。',
        usernameTaken: '这个用户名已被使用。',
        emailTaken: '这个邮箱已经绑定在另一个账号上。',
        weakPassword: '请至少使用 8 位字符。',
        malformedLibrary: '这份 Token 库无法读取，请刷新页面后重试。',
        paymentMethodDisabled: '这个支付方式当前不可用。',
        paymentProviderNotConfigured: '这个支付渠道还没有完成配置，暂时不能收款。',
        paymentPriceInvalid: '这个价格当前不可用。',
        resetInvalid: '这个链接已经用过了。如果你刚刚设置了新密码，直接用新密码登录即可；否则请重新申请一次。',
        network: '无法连接服务器，请检查网络后重试。'
      }
    },
    language: {
      label: '语言',
      english: 'EN',
      chinese: '中文'
    },
    sidebar: {
      title: 'Hertls',
      description: '几分钟内创建你的 Figma 设计系统。',
      nav: {
        create: '创建',
        preview: '预览',
        download: '下载'
      }
    },
    landing: {
      navLabel: '开始使用',
      headingLead: '创建你的',
      headingAccent: 'Figma',
      headingTrail: '设计系统',
      description: '设置品牌基础信息，其余内容由 Hertls 自动生成。',
      login: '登录',
      create: '创建',
      createHint: '从一个品牌主色开始，由 Hertls 生成整套系统。',
      import: '导入',
      importHint: '把从 Figma 导出的 Bundle 带回来。',
      importAlternative: '还没有可导入的内容？',
      seo: {
        locale: 'zh-CN',
        eyebrow: 'Figma 设计系统 Token 工作台',
        title: 'Hertls — Figma 设计系统 Token Studio',
        pageTitle: 'Figma 设计系统 Token 工作台 | Hertls',
        noIndexTitle: 'Hertls 应用',
        description:
          'Hertls 是面向 Figma 的浏览器端设计系统 Token 工作台，可生成、校验、预览并导出 Variables、Styles、绑定关系、组件 Token 和图标资源。',
        pageDescription:
          '了解 Hertls 如何在一套工作流中生成、校验并导出 Figma Variables、Styles、绑定关系、组件 Token 和图标库。',
        noIndexDescription: 'Hertls 工作区与账号页面。',
        lead: '把 Figma 设计系统 Token 变成可重复的生产流程。',
        features: [
          {
            title: '生成 Figma Variables',
            description: '从一个品牌主色开始，基于同一数据源生成 Theme、Scale、Semantic、Brand 和 Component Token。'
          },
          {
            title: '导入前自动校验',
            description: '在写入 Figma 前检查 Alias、Mode、Scope、Web Code Syntax、对比度和 Style 绑定关系。'
          },
          {
            title: '导出完整设计系统',
            description: '下载 Figma import bundle、Portable Tokens、Styles、Bindings、组件和图标库资源。'
          }
        ],
        workflowTitle: '从品牌输入到 Figma 设计系统',
        workflowDescription: 'Hertls 把通常分散在设计工具和工程流程中的创建、质量检查和导入连接起来。',
        workflow: [
          { title: '设置基础信息', description: '选择品牌色、字体和可选的图标集。' },
          { title: '构建设计系统 Token', description: '在生成的库中调整 Variables、Styles 和组件角色。' },
          { title: '检查规范', description: '处理结构、Alias、对比度和绑定关系问题。' },
          { title: '导出并导入', description: '下载 Bundle，再在 Figma Desktop 中运行 Hertls 插件。' }
        ],
        faqTitle: 'Figma 设计系统 Token 常见问题',
        faq: [
          {
            question: 'Hertls 可以为 Figma 生成什么？',
            answer: 'Hertls 可以从同一个 Token 库生成 Figma Variables、右侧面板 Styles、Style 到 Variable 的绑定、组件 Token 和可选的图标库资源。'
          },
          {
            question: 'Hertls 能在导入前检查设计系统吗？',
            answer: '可以。Spec Gate 会在导出前检查集合结构、Mode、Alias、Scope、Web Code Syntax、颜色对比度和绑定引用。'
          },
          {
            question: 'Hertls 如何把 Token 写入 Figma？',
            answer: '先在浏览器中导出 Figma import bundle，再在 Figma Desktop 中运行本地 Hertls Design Import 插件。插件会按顺序创建或更新资源。'
          }
        ]
      }
    },
    create: {
      eyebrow: '创建',
      title: '创建你的 Figma 系统',
      description: '设置品牌基础信息，其余内容由 Hertls 自动生成。',
      brand: '品牌',
      brandTitle: '构建你的品牌色板',
      brandSubtitle: '选择一个主色，Hertls 会处理剩下的部分。',
      brandDescription: '从一个品牌主色开始，色阶和语义颜色会自动更新。',
      palette: '生成的色板',
      typography: '字体',
      typographyDescription: '选择系统使用的字体。',
      icons: '图标',
      iconsDescription: '可选。为 Figma 组件和代码 Token 添加图标库。',
      advanced: '高级设置',
      advancedDescription: 'Token 编辑器、Styles、Bindings 和开发者详情。',
      next: '下一步',
      continue: '继续到预览',
      colorLabel: '品牌色',
      invalidColor: '请输入有效的 HEX 颜色，例如 #381E72。',
      importTitle: '反哺 Figma Bundle',
      importDescription: '把从 Figma 导出的文件拖入这里，先预览真实系统，再与当前草稿对比。',
      importButton: '选择 Bundle 文件',
      importReplace: '采用导入系统',
      importedLabel: '已导入参考',
      importedFiles: '{count} 个文件',
      importError: '无法读取这个 Bundle。请确认包含 manifest.json 和各集合的 JSON 文件。',
      importReady: 'Bundle 已解析，预览现在使用导入的 Token。',
      importKeepCurrent: '保留当前草稿',
      importElsewhere: '已经有从 Figma 导出的 Bundle？'
    },
    bundle: {
      variables: '变量',
      styles: '样式',
      bindings: '绑定',
      components: '组件集',
      iconSets: '图标集',
      primary: '主色',
      font: '字体',
      imported: '导入的 Figma Bundle',
      current: '当前草稿',
      changed: '有变化',
      same: '一致',
      sourceImported: '正在预览导入的 Figma Token',
      sourceCurrent: '正在预览当前草稿 Token'
    },
    overview: {
      eyebrow: '品牌',
      title: '从品牌主色开始',
      description: '先生成系统，再只调整真正需要修改的部分。',
      health: {
        ready: '可以导出',
        blocked: '存在 {count} 个阻断问题，暂不可导出',
        warnings: '{count} 项警告',
        unsynced: '{count} 项未同步变更'
      },
      restored: '已恢复 {when} 保存的库。所有改动都会保存在本浏览器中。',
      reset: '恢复演示库',
      status: {
        demo: '这是演示库——可以放心探索。',
        customized: '该库已被自定义修改。'
      },
      confirmReset: '确定要恢复为演示库吗？当前的修改将会丢失。',
      justReset: '已恢复演示库，从上方的品牌色开始探索吧。'
    },
    sections: {
      system: {
        eyebrow: '系统',
        title: '搭建设计 Token 系统',
        description: '按 Variables → Styles → Bindings 的顺序完成。',
        navLabel: '系统模块'
      },
      check: {
        eyebrow: '检查',
        title: '只处理需要关注的问题',
        description: '先修复阻断项，再确认警告后进入导出。'
      },
      export: {
        eyebrow: '导出',
        title: '预览并导出',
        description: '优先下载主导入包；开发 Payload 保留为高级工具。'
      }
    },
    stepBar: {
      label: '进度',
      status: {
        notStarted: '即将开始',
        inProgress: '当前步骤',
        visited: '已完成',
        done: '已完成'
      }
    },
    healthBar: {
      label: '库健康度',
      error: '{count} 个阻断项',
      errors: '{count} 个阻断项',
      warning: '{count} 个警告',
      warnings: '{count} 个警告',
      unsyncedOne: '{count} 项未同步',
      unsynced: '{count} 项未同步',
      exportReady: '可以导入 Figma',
      exportBlockedOne: '修复 {count} 个问题后下载',
      exportBlocked: '修复 {count} 个问题后下载',
      openMessages: '打开消息',
      messagesTitle: '消息',
      allClear: '一切正常，没有待处理的问题。',
      moreCount: '还有 {count} 项',
      openSpecGate: '打开规范检查',
      unsyncedAction: '查看未同步的面板'
    },
    disclosure: {
      roles: '个角色',
      tokens: '个 token',
      products: '个产品',
      variables: '个变量',
      styles: '个样式',
      bindings: '条绑定',
      passing: '条通过',
      showPassing: '已通过的检查',
      colourScales: '数值比例',
      roleTable: '角色表',
      coverage: '组件覆盖检查',
      collections: '本库的集合',
      developerPayloads: '开发 Payload',
      advanced: '高级',
      needsAttention: '项待处理',
      clear: '全部通过'
    },
    tokenFilters: {
      searchPlaceholder: '搜索 Token 或引用目标',
      category: '分类',
      allCategories: '全部分类',
      modifiedOnly: '仅已修改',
      issuesOnly: '仅异常项',
      clear: '清除筛选',
      results: '个 Token',
      modified: '已修改',
      issue: '异常',
      emptyTitle: '没有匹配的 Token',
      emptyDescription: '清除筛选条件或尝试更宽泛的关键词。'
    },
    variables: {
      fontFamily: {
        title: '全局字体',
        label: '字体',
        nameLabel: '字体名称',
        custom: '其他 — 手动输入',
        groups: {
          ui: '界面无衬线 — 拉丁',
          cjk: '中日韩'
        },
        description:
          '整套系统用一个字体。这个名称会变成 Figma 里一个 scope 为 FONT_FAMILY 的 STRING 变量，所有文本样式的字体都绑定到它——换字体只改一处，不是六处。',
        preview: '照照新磨剑 书阁读书学 The quick brown fox 0123456789',
        note: '列表里全是 Google Fonts——Figma 自带、无需上传，且都是 OFL 或 Apache 2.0 授权，可直接商用。其他字体请按 Figma 里的写法精确输入：差一个字符就匹配不到，而导入时这只是一条警告。'
      },
      iconLibrary: {
        title: '图标库',
        weightLabel: '字重',
        defaultBadge: '默认',
        description:
          '按需勾选图标库，可多选，也可以一个都不选。两个库都以字体图标形式发布，所以每个选择本质上是一个字体名——一个 scope 为 FONT_FAMILY 的 Figma STRING 变量。第一个勾选的库就是 icon-family/default 指向的那个。',
        previewLabel: '示例图标',
        countLabel: '个图标',
        note: 'Phosphor 每个字重是独立的字体名，所以字重包含在字体名里。在这里勾选只决定生成哪些 token；要不要在 Figma 里再建一页图标组件，是导入对话框里的开关。该页画的是矢量，无需安装字体。',
        emptyNote: '当前没有选图标库，所以库里不会有图标 token。但两个库在每次导出里都会带上，所以照样可以在导入对话框里建出「Icons Library」页，之后再回来勾选采用哪个。'
      },
      title: 'Variables',
      description: '按五个工作区构建设计系统。',
      collectionCount: 'collections',
      workspace: {
        navLabel: 'Variables 工作区',
        foundation: 'Foundation',
        foundationMeta: 'Theme + Scale',
        semantic: 'Semantic',
        semanticMeta: '角色 + 密度',
        brand: 'Brand',
        brandMeta: '产品模式',
        component: 'Component',
        componentMeta: '组件别名',
        inspect: 'Inspect',
        inspectMeta: '覆盖 + Collections'
      },
      policy: {
        sourceOfTruth: '唯一真源',
        scopesRequired: '必须设置 Scoping',
        codeSyntaxRequired: '必须填写 Web Code Syntax'
      },
      diagram: {
        ariaLabel: '变量分层架构：Theme、Scale、Semantic、Brand、Component',
        notCreated: '尚未创建',
        aliasHint: 'Semantic、Brand、Component 都指回更早的层——绝不指向后面。'
      },
      table: {
        variable: '变量',
        type: '类型',
        scopes: '作用域',
        webSyntax: 'Web 代码名',
        modeValues: 'Mode 取值',
        none: '无',
        hidden: '隐藏发布',
        publishable: '可发布'
      },
      ramp: {
        title: 'UI 系统色阶生成器',
        description: '基于少量明确的颜色角色，生成一致的 OKLCH 色彩系统。',
        primitiveName: 'Figma 变量组名称',
        baseColor: '基准色——Hex 或 OKLCH',
        asOklch: '切换为 OKLCH',
        asHex: '切换为 Hex',
        outOfGamut: '已压低彩度以落入 sRGB',
        themes: '上排明色、下排暗色——两条色阶每一档的含义完全相同',
        showDetail: '查看完整 12 档色阶',
        generate: {
          title: '用一个品牌色生成整套系统',
          description: '输入主色后自动推导中性色、状态色和图表色，生成后仍可单独编辑。',
          modes: {
            generated: '由主色生成',
            manual: '高级手动配置'
          },
          primaryLabel: '主品牌色——Hex 或 OKLCH',
          strategyLabel: '策略',
          strategyHint: '策略只影响推导色，不改变主色。',
          strategies: {
            conservative: 'Conservative 克制',
            balanced: 'Balanced 均衡',
            expressive: 'Expressive 张扬'
          },
          action: '生成系统',
          generated: '已生成',
          preview: '生成结果预览',
          collision: '以下角色推导出了同一个颜色:{pairs}。状态色相就是它的含义,不能为了避开品牌色而挪动;品牌色也不该由工具改动——请在下方手动调整其中一个。',
          chartNote: '图表请同时使用标签、形状或纹理作为第二识别通道。',
          overwriteNote: '点击生成才会更新推导色；再次生成前，手动调整不会被覆盖。',
          achromatic: '该品牌色没有可用的色相——在这个彩度下,色相角只是取整噪声。主色会原样保留;由它推导的颜色改用紫色作为回退色相。'
        },
        onColor: '实测前景色',
        alphaRamp: '中性透明阶——阴影与遮罩',
        against: {
          white: '白色文字',
          ink: '墨色文字'
        },
        semanticTargets: '语义目标',
        priority: {
          core: '核心',
          conditional: '条件必需',
          optional: '可选'
        },
        copyJson: '复制 JSON',
        copied: '已复制',
        invalidBase: '请输入 3 位或 6 位 Hex 色值，或 CSS oklch()——例如 oklch(72% 0.15 232)。',
        baseStep: '主色',
        roles: {
          neutral: '中性色',
          primary: '主色',
          success: '成功色',
          warning: '警告色',
          danger: '危险色',
          info: '信息色',
          accent: '强调色',
          secondary: '第二品牌色',
          chart: '图表色'
        },
        chartSeries: '图表色 {n}',
        roleUsage: {
          neutral: '承载表面、文字、图标、边框、遮罩、禁用态，是 UI 系统骨架',
          primary: '承载主 CTA、链接、选中态、焦点环，是品牌与操作的主驱动色',
          success: '当成功状态高频出现，并需要统一背景、前景、边框时启用',
          warning: '当注意、待处理、风险状态是产品高频语言时启用',
          danger: '承载破坏性操作、错误、校验失败、关键状态',
          info: '承载中性通知、提示、帮助状态、信息横幅',
          accent: '承载不应抢主操作的产品高光、推荐、特色状态',
          secondary: '只有品牌确实存在第二色相时启用；否则次要操作应映射到 neutral 或 primary 浅色档',
          chart: '面向仪表盘和数据可视化；只有确实有图表需求时再扩成多组图表色阶'
        }
      },
      primitives: {
        eyebrow: 'Theme 与 Scale',
        title: 'Theme 与 Scale：其余各层引用的取值',
        description: '颜色色阶进入 Theme（带明暗切换）；数值比例进入 Scale（无模式）。',
        syncToPrimitives: '同步 Theme 与 Scale',
        syncBlocked: '请先修正 {roles} 的基准 Hex——无法解析的颜色会让整条色阶消失，所有指向它的语义别名都会悬空。',
        synced: '已同步',
        colourLivesInBrand: '本次同步包含在「品牌」步骤生成的 {count} 条色阶——需要调整请回到那里。',
        valueStep: '数字、间距、字号等尺度',
        fontStep: '字体',
        iconStep: '图标库',
        valuesTitle: 'Scale 数值编辑',
        valuesDescription: '编辑间距、尺寸、圆角、描边、字号、行高、透明度、模糊与层级。它们全部进入单模式的 Scale。',
        groups: {
          space: '间距',
          size: '尺寸',
          radius: '圆角',
          border: '描边宽度',
          fontSize: '字号',
          lineHeight: '行高',
          opacity: '透明度',
          blur: '模糊半径',
          elevation: '层级'
        },
        groupDescriptions: {
          space: '以 4px 为基准，供 gap 和 padding 语义变量引用。',
          size: '可复用的控件高度与图标尺寸。',
          radius: '组件和表面的圆角原子值。',
          border: '分隔线、常规描边、强调描边和焦点环线宽。',
          fontSize: '字号原子值，后续供 Text Styles 引用。',
          lineHeight: '与每个 font-size 档位配对的行高值。',
          opacity: '10 层透明度梯度。状态和遮罩在 Semantic 层挑其中一档。',
          blur: '阴影模糊半径（像素），供 Effect Style 绑定。',
          elevation: '供 Effect 映射使用的数字层级。'
        }
      },
      semantic: {
        eyebrow: 'Semantic 创建',
        title: 'Semantic：设计师直接绑定的角色',
        description: '每个角色映射一个档位名，明暗由 Theme 的开关解析。',
        syncToSemantic: '同步到 Semantic',
        synced: '已同步',
        token: 'Semantic token',
        target: '引用的档位',
        scopes: '作用域',
        coverageTitle: '组件覆盖检查',
        coverageDescription: '参考 Ant Design 常见组件族作为实用检查清单。只有多个组件共享的缺口，才应补进 Semantic。',
        covered: '已覆盖',
        missing: '缺失',
        coverageGroups: {
          general: '通用',
          layout: '布局',
          navigation: '导航',
          dataEntry: '数据录入',
          dataDisplay: '数据展示',
          feedback: '反馈',
          other: '其他'
        },
        coverageDimensions: {
          color: '颜色角色',
          state: '交互状态',
          layout: '间距、尺寸与字阶（Scale）'
        },
        unusedTitle: '未被引用的 token',
        unusedDescription:
          '反向校验：没有任何组件族认领的角色。要么归入某个组件族，要么从集合中删除。',
        allReferenced: '全部已引用',
        unreferenced: '个未引用'
      },
      spacing: {
        eyebrow: '数值角色',
        title: '密度感知的间距、尺寸与字阶',
        description: 'Default 引用 Scale；Compact 与 Comfortable 是密度开关切换的字面值。',
        syncToSpacing: '同步数值角色',
        synced: '已同步',
        token: 'Numeric role',
        modes: {
          default: 'Default（别名）',
          compact: 'Compact',
          comfortable: 'Comfortable'
        }
      },
      brand: {
        eyebrow: 'Brand 设置',
        title: '创建可选的 Brand 覆盖层',
        description: '一个产品即一个模式，选定自己的品牌色阶即可。',
        syncToBrand: '同步到 Brand',
        synced: '已同步',
        token: 'Brand token',
        productName: '产品名称',
        productPlaceholder: '产品',
        productRamp: '品牌色阶',
        addProduct: '新增产品',
        removeProduct: '删除',
        syncBlocked: '同步前请为每个产品填写不重复的名称——名称会成为 Figma 里的模式名。'
      },
      component: {
        eyebrow: 'Component 设置',
        title: '创建组件内部 token',
        description: '组件唯一直接绑定的层，每个取值都引用 Semantic 或 Brand。',
        syncToComponent: '同步到 Component',
        synced: '已同步',
        token: 'Component token',
        source: '来源集合',
        target: '引用的 token'
      }
    },
    styles: {
      title: 'Styles',
      description: '生成 Figma Paint / Text / Effect / Grid Styles。',
      count: 'styles',
      show: '浏览 Styles',
      paint: 'Paint Styles',
      text: 'Text Styles',
      effect: 'Effect Styles',
      grid: 'Grid Styles',
      browser: {
        searchPlaceholder: '搜索 Style 名称或数值',
        category: '类型',
        allCategories: '全部类型',
        modifiedOnly: '仅已绑定',
        issuesOnly: '仅异常项',
        clear: '清除筛选',
        results: '个 Style',
        modified: '已绑定',
        issue: '异常',
        emptyTitle: '没有匹配的 Style',
        emptyDescription: '清除筛选条件或尝试更宽泛的关键词。',
        bindingCount: '{count} 条绑定',
        gridUnbound: '无绑定 API'
      },
      setup: {
        eyebrow: 'Styles 生成',
        title: 'Styles 由角色推导,而不是手工罗列',
        description: 'Paint / Text / Effect Style 全部由角色生成，样式选择器不会与角色脱节。',
        sync: '同步 Styles 与 Bindings',
        synced: '已同步',
        counts: '{paint} 个 Paint · {text} 个 Text · {effect} 个 Effect · {bindings} 条绑定',
        roleCount: '{count} 个角色',
        gridNote:
          'Grid Style 保持不动:Figma 没有对应的绑定 API,没有可推导的东西,改由 Spec Gate 检查它的数值是否与 Spacing 保持一致。'
      }
    },
    bindings: {
      title: 'Bindings',
      description: '把 Styles 与 Variables 连接起来。',
      count: 'bindings',
      show: '浏览 Bindings',
      browser: {
        searchPlaceholder: '搜索 Style、属性或 Variable',
        category: 'Style 类型',
        allCategories: '全部类型',
        modifiedOnly: '仅缺失项',
        issuesOnly: '仅异常项',
        clear: '清除筛选',
        results: '条绑定',
        modified: '缺失',
        issue: '异常',
        missing: '缺失',
        valid: '正常',
        emptyTitle: '没有匹配的 Binding',
        emptyDescription: '清除筛选条件或尝试更宽泛的关键词。'
      },
      table: {
        style: 'Style',
        property: '属性',
        variable: 'Variable',
        note: '备注'
      },
      details: {
        eyebrow: 'Binding 详情',
        emptyTitle: '选择一条 Binding',
        emptyDescription: '选择列表中的一行查看引用目标与备注。'
      }
    },
    importExport: {
      title: '你的 Figma 系统已准备就绪。',
      description: '下载 Bundle，然后使用 Hertls Design Import 插件导入。',
      navLabel: '导出模块',
      nav: { deliverables: '交付物', preview: '实时预览', developer: '开发者' },
      beforeExport: '导出前检查',
      primary: '主交付',
      reviewCheck: '打开检查',
      readiness: {
        blocked: { title: '导出已阻断', description: '先修复阻断项，再下载 Figma 导入包。' },
        attention: { title: '可导出，仍有待确认项', description: '当前可以导出，但仍有警告或人工复核。' },
        ready: { title: '可以导出', description: '当前没有阻断、警告或待复核项。' }
      },
      actions: {
        figmaDtcg: '下载 Figma 导入包',
        iconsOnly: '只下载图标',
        portableTokens: '下载通用 Token JSON'
      },
      actionDescriptions: {
        figmaDtcg: '包含 Variables、Styles、Bindings、组件和图标，用于 Figma 导入插件。',
        portableTokens: '面向 Figma 插件流程之外的通用 JSON 快照。',
        iconsOnly: '仅导出当前图标库，不修改 Variables 或 Styles。'
      },
      iconsHint: '是否创建图标组件页，由 Figma 导入插件中的开关决定。',
      advancedExports: '高级导出',
      importTitle: '如何导入 Figma',
      pluginEyebrow: 'Figma 桌面端插件',
      downloadPlugin: '下载 Hertls Design Import 插件',
      importSteps: [
        '下载下方的插件并解压。',
        '在 Figma 桌面端选择 Plugins → Development → Import plugin from manifest，选中解压后的 manifest.json。',
        '下载下方的 Bundle 并解压。',
        '运行插件，将解压出的所有 JSON 文件拖入上传区，然后点击 Import。'
      ],
      back: '返回',
      confirmWarnings: '仍有 {count} 项警告未处理，确定要导出吗？',
      preparing: '正在准备…',
      downloadError: '导出准备失败，请重试。'
    },
    preview: {
      title: '实时预览',
      description: '下载前最后确认主题与密度。',
      themeLabel: '主题',
      theme: { split: '对比', light: '浅色', dark: '深色' },
      cardTitle: '卡片标题',
      cardBody: '正文文字位于抬升表面上，比背后的页面浅一档。',
      cardLink: '一个链接',
      inputPlaceholder: '输入框占位符',
      badge: '成功',
      primaryAction: '主操作',
      secondaryAction: '次操作',
      densityLabel: '密度',
      density: {
        default: '默认',
        compact: '紧凑',
        comfortable: '宽松'
      },
      continue: '继续到下载'
    },
    payloads: {
      copy: '复制',
      copied: '已复制',
      download: '下载',
      variables: {
        title: 'Variables payload',
        description: '只创建 Figma Variables，不创建右侧 Styles。'
      },
      styles: {
        title: 'Styles payload',
        description: '只创建 Figma 右侧面板 Styles，不创建 Variables。'
      },
      bindings: {
        title: 'Bindings payload',
        description: '只执行 Style → Variable 绑定。'
      },
      createAll: {
        title: 'Create all payload',
        description: '依次创建 Variables、Styles，并绑定二者。'
      },
      restDraft: {
        title: 'REST Variables 草案',
        description: '仅用于后端调用 Figma REST Variables API 的草案。'
      }
    },
    validation: {
      title: '规范检查',
      subtitle: '导出前检查',
      description: '先修复阻断项，再检查警告。',
      summary: {
        errors: '阻断项',
        warnings: '警告项',
        reviews: '人工复核',
        passes: '通过项'
      },
      severity: {
        error: '阻断',
        warning: '警告',
        review: '复核',
        pass: '通过'
      },
      locate: '定位',
      filters: {
        attention: '需要处理',
        blockers: '阻断项',
        warnings: '警告项',
        reviews: '人工复核',
        passed: '已通过',
        search: '搜索问题',
        searchPlaceholder: '搜索标题或说明',
        allSections: '全部分类',
        clear: '清除筛选',
        results: '{shown} / {total}',
        noResults: '当前筛选条件下没有匹配的检查项。'
      },
      detail: {
        title: '问题详情',
        empty: '选择一个检查项，查看影响与建议修复方式。',
        what: '需要处理什么',
        impact: '为什么重要',
        fix: '建议修复',
        manual: '人工复核',
        manualHint: '这一项需要视觉或流程判断，无法自动定位到单一系统对象。',
        locate: '在系统中定位'
      },
      guidance: {
        architecture: {
          impact: '集合结构是 Alias、导入、模式切换和下游消费方共同依赖的基础契约。',
          fix: '先恢复规范的集合名称、角色、发布状态和确定性顺序，再继续后续操作。'
        },
        naming: {
          impact: '稳定的命名能让搜索、代码生成、导出和开发交付保持可预测。',
          fix: '将相关 Token 改为规范的小写斜杠结构，并避免把具体实现值写进名称。'
        },
        modes: {
          impact: '错误的 Mode 会制造多余开关、缺失值，或让主题与密度行为在 Figma 中不一致。',
          fix: '让集合只承担预期的模式轴，并确保每个变量在每个 Mode 下都有明确取值。'
        },
        aliasing: {
          impact: '失效或跨层级 Alias 会中断系统更新传递，也可能让产品 UI 直接消费 Primitives。',
          fix: '把 Alias 指向允许的上游层级中的现有变量，并移除不合理的 Primitive 依赖。'
        },
        scoping: {
          impact: '过宽 Scope 会污染 Figma 选择器，缺失 Code Syntax 则会削弱开发交付。',
          fix: '设置明确的 Figma Scope，并为可消费的颜色与间距 Token 补齐 Web Code Syntax。'
        },
        color: {
          impact: '色彩问题可能降低可读性、破坏 Dark Mode，或让交互状态难以区分。',
          fix: '调整对应色阶或语义配对，并重新检查明暗主题下的对比度与状态区分。'
        },
        usage: {
          impact: '组件与 Style 应依赖语义契约，系统变化才能安全地继续向下游传递。',
          fix: '将消费方改绑到支持的 Semantic 或 Component Token，再同步对应 Style 或 Binding。'
        },
        publishing: {
          impact: '即使当前文件正常，没有清晰变更契约的发布仍可能破坏下游使用方。',
          fix: '先清除阻断项、完成人工复核，并准备发布说明与版本策略后再发布。'
        }
      }
    }
  }
};

export type AppCopy = (typeof translations)['en'];

export function getCopy(language: Language): AppCopy {
  return translations[language];
}
