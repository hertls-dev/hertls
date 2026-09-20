import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import type { AppCopy } from '../../i18n';
import { PublicNav } from '../../components/PublicNav';
import { ColorRampGenerator, type SystemColorInput } from '../variables/ColorRampGenerator';
import { FontFamilyEditor } from '../variables/FontFamilyEditor';
import { IconLibraryEditor, type IconLibrarySelection } from '../variables/IconLibraryEditor';
import { SectionCard } from '../../shared/ui/SectionCard';
import { Disclosure } from '../../shared/ui/Disclosure';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface BrandCreatePageProps {
  colors: SystemColorInput[];
  fontFamily: string;
  iconLibrary: IconLibrarySelection;
  copy: AppCopy;
  onColorsChange: (colors: SystemColorInput[]) => void;
  onGenerate: (colors: SystemColorInput[]) => void;
  onFontFamilyChange: (fontFamily: string) => void;
  onIconLibraryChange: (selection: IconLibrarySelection) => void;
  onReset: () => void;
  onNext: () => void;
}

export function BrandCreatePage({
  colors,
  fontFamily,
  iconLibrary,
  copy,
  onColorsChange,
  onGenerate,
  onFontFamilyChange,
  onIconLibraryChange,
  onReset,
  onNext
}: BrandCreatePageProps) {
  const [paletteVisible, setPaletteVisible] = useState(false);

  return (
    <main className={`brand-create-page${paletteVisible ? ' brand-create-page--generated' : ''}`}>
      <div className="landing__backdrop" aria-hidden="true" />
      <PublicNav copy={copy} />

      <div className="brand-create-page__stage">
        <ColorRampGenerator
          colors={colors}
          onColorsChange={onColorsChange}
          onGenerate={onGenerate}
          copy={copy}
          onSimplifiedPaletteChange={setPaletteVisible}
          simplified
        />
      </div>

      {paletteVisible ? (
        <nav className="brand-create-page__actions motion" data-motion="slide-up" aria-label={copy.create.brand}>
          <button className="brand-create-page__back" type="button" disabled>
            <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>{copy.auth.shared.back}</span>
          </button>
          <button className="brand-create-page__next" type="button" onClick={onNext}>
            <span>{copy.create.next}</span>
            <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </nav>
      ) : null}

      <section className="create-supporting-page" aria-labelledby="create-supporting-title">
        <header className="create-supporting-page__header">
          <div>
            <p className="eyebrow">{copy.create.eyebrow}</p>
            <h2 id="create-supporting-title">{copy.create.title}</h2>
            <p>{copy.create.description}</p>
          </div>
          <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onReset}>
            {copy.overview.reset}
          </Button>
        </header>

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

        <p className="create-import-link">
          {copy.create.importElsewhere} <Link to="/import">{copy.create.importTitle}</Link>
        </p>

        <Disclosure title={copy.create.advanced} meta={copy.create.advancedDescription}>
          <p className="advanced-explainer">{copy.create.advancedDescription}</p>
        </Disclosure>

        <div className="workflow-actions">
          <span className="workflow-actions__status">{copy.overview.status.customized}</span>
          <Button type="button" onClick={onNext}>{copy.create.continue}</Button>
        </div>
      </section>
    </main>
  );
}
