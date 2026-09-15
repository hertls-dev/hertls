import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { rgbaToHex } from '../../lib/color';
import { styleElementId } from '../../lib/checkLocate';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { StylesSetupPanel } from './StylesSetupPanel';

export function StylesManager({
  library,
  onLibraryChange,
  copy,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  onDirtyChange?: (panelId: string, dirty: boolean) => void;
}) {
  const styleCount =
    library.styles.paint.length + library.styles.text.length + library.styles.effect.length + library.styles.grid.length;

  return (
    <SectionCard
      title={copy.styles.title}
      description={copy.styles.description}
      aside={
        <span className="count-pill">
          {styleCount} {copy.styles.count}
        </span>
      }
    >
      <StylesSetupPanel
        library={library}
        onLibraryChange={onLibraryChange}
        copy={copy}
        onDirtyChange={(dirty) => onDirtyChange?.('styles-setup', dirty)}
      />

      {/*
        Not lazily built like Bindings below: a Spec Gate finding's Locate action needs these
        rows to exist in the DOM to jump to, whether or not this section has ever been opened —
        the same reason the collection tables stay eagerly rendered behind their own Disclosure.
      */}
      <Disclosure title={copy.styles.show} meta={`${styleCount} ${copy.styles.count}`}>
        <div className="style-grid style-grid--four">
          <div className="style-column">
            <h3>{copy.styles.paint}</h3>
            {library.styles.paint.map((style) => (
              <article className="style-item" key={style.id} id={styleElementId('PAINT', style.name)}>
                <span className="paint-dot" style={{ background: style.color ? rgbaToHex(style.color) : 'var(--color-primary-9)' }} />
                <div>
                  <strong>{style.name}</strong>
                  <small>{style.description}</small>
                </div>
              </article>
            ))}
          </div>

          <div className="style-column">
            <h3>{copy.styles.text}</h3>
            {library.styles.text.map((style) => (
              <article className="style-item" key={style.id} id={styleElementId('TEXT', style.name)}>
                <span className="text-dot">T</span>
                <div>
                  <strong>{style.name}</strong>
                  <small>
                    {style.fontFamily} {style.fontStyle} · {style.fontSize}/{style.lineHeight}
                  </small>
                </div>
              </article>
            ))}
          </div>

          <div className="style-column">
            <h3>{copy.styles.effect}</h3>
            {library.styles.effect.map((style) => (
              <article className="style-item" key={style.id} id={styleElementId('EFFECT', style.name)}>
                <span className="effect-dot" />
                <div>
                  <strong>{style.name}</strong>
                  <small>
                    {style.effect.type} · radius {style.effect.radius}
                  </small>
                </div>
              </article>
            ))}
          </div>

          <div className="style-column">
            <h3>{copy.styles.grid}</h3>
            {library.styles.grid.map((style) => (
              <article className="style-item" key={style.id} id={styleElementId('GRID', style.name)}>
                <span className="grid-dot">#</span>
                <div>
                  <strong>{style.name}</strong>
                  <small>
                    {style.layoutGrid.pattern} · {style.layoutGrid.count ?? 1} tracks
                  </small>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Disclosure>
    </SectionCard>
  );
}
