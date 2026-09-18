import type { ReactNode } from 'react';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { ColorRampGenerator, type SystemColorInput } from '../variables/ColorRampGenerator';
import { FontFamilyEditor } from '../variables/FontFamilyEditor';
import { IconLibraryEditor, type IconLibrarySelection } from '../variables/IconLibraryEditor';
import { BundleImportPanel } from '../import-export/BundleImportPanel';
import type { ImportedFigmaBundle } from '../../lib/figmaBundle';
import type { TokenLibrary } from '../../domain/types';
import { Button } from '@/components/ui/button';

interface CreateStepProps {
  colors: SystemColorInput[];
  fontFamily: string;
  iconLibrary: IconLibrarySelection;
  copy: AppCopy;
  onColorsChange: (colors: SystemColorInput[]) => void;
  onGenerate: (colors: SystemColorInput[]) => void;
  onFontFamilyChange: (fontFamily: string) => void;
  onIconLibraryChange: (selection: IconLibrarySelection) => void;
  onContinue: () => void;
  onReset: () => void;
  library: TokenLibrary;
  importedBundle: ImportedFigmaBundle | null;
  onBundleLoaded: (bundle: ImportedFigmaBundle) => void;
  onUseImportedBundle: (bundle: ImportedFigmaBundle) => void;
  onKeepCurrentBundle: () => void;
  advancedContent?: ReactNode;
}

export function CreateStep({
  colors,
  fontFamily,
  iconLibrary,
  copy,
  onColorsChange,
  onGenerate,
  onFontFamilyChange,
  onIconLibraryChange,
  onContinue,
  onReset,
  advancedContent,
  library,
  importedBundle,
  onBundleLoaded,
  onUseImportedBundle,
  onKeepCurrentBundle
}: CreateStepProps) {
  return (
    <section className="workflow-step workflow-step--create" aria-labelledby="create-title">
      <header className="workflow-intro">
        <p className="eyebrow">{copy.create.eyebrow}</p>
        <h1 id="create-title">{copy.create.title}</h1>
        <p>{copy.create.description}</p>
        <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onReset}>{copy.overview.reset}</Button>
      </header>

      <div className="create-grid">
        <ColorRampGenerator
          key={colors.find((color) => color.id === 'primary')?.base}
          colors={colors}
          onColorsChange={onColorsChange}
          onGenerate={onGenerate}
          copy={copy}
          simplified
        />

        <SectionCard title={copy.create.typography} description={copy.create.typographyDescription}>
          <FontFamilyEditor
            fontFamily={fontFamily}
            onFontFamilyChange={onFontFamilyChange}
            copy={copy}
            simplified
          />
        </SectionCard>

        <SectionCard title={copy.create.icons} description={copy.create.iconsDescription}>
          <IconLibraryEditor
            iconLibrary={iconLibrary}
            onIconLibraryChange={onIconLibraryChange}
            copy={copy}
            simplified
          />
        </SectionCard>
      </div>

      <BundleImportPanel
        copy={copy}
        library={library}
        bundle={importedBundle}
        onLoaded={onBundleLoaded}
        onUseImported={onUseImportedBundle}
        onKeepCurrent={onKeepCurrentBundle}
      />

      <Disclosure title={copy.create.advanced} meta={copy.create.advancedDescription}>
        <p className="advanced-explainer">{copy.create.advancedDescription}</p>
        {advancedContent}
      </Disclosure>

      <div className="workflow-actions">
        <span className="workflow-actions__status">{copy.overview.status.customized}</span>
        <Button type="button" onClick={onContinue}>{copy.create.continue}</Button>
      </div>
    </section>
  );
}
