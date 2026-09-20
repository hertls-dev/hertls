import type { ReactNode } from 'react';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { ColorRampGenerator, type SystemColorInput } from '../variables/ColorRampGenerator';
import { FontFamilyEditor } from '../variables/FontFamilyEditor';
import { IconLibraryEditor, type IconLibrarySelection } from '../variables/IconLibraryEditor';
import { Link } from 'react-router-dom';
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
  advancedContent
}: CreateStepProps) {
  return (
    <section className="workflow-step workflow-step--create" aria-labelledby="create-title">
      <header className="workflow-intro">
        <p className="eyebrow">{copy.create.eyebrow}</p>
        <h1 id="create-title">{copy.create.title}</h1>
        <p>{copy.create.description}</p>
        <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onReset}>{copy.overview.reset}</Button>
      </header>

      <div className="create-brand-stage">
        <ColorRampGenerator
          colors={colors}
          onColorsChange={onColorsChange}
          onGenerate={onGenerate}
          copy={copy}
          simplified
        />
      </div>

      <div className="create-grid create-grid--supporting">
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

      {/* Import is its own page now. The pointer stays, because someone who opened Create by
          habit should not have to go home to find the other way in. */}
      <p className="create-import-link">
        {copy.create.importElsewhere} <Link to="/import">{copy.create.importTitle}</Link>
      </p>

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
