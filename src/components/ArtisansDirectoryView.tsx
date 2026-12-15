import { ArrowRight, MapPin } from 'lucide-react';
import { ArtisanStudio, getProductPricing, HandicraftProduct, ViewMode } from '../types';

interface ArtisansDirectoryViewProps {
  artisans: ArtisanStudio[];
  products: HandicraftProduct[];
  onFilterByArtisan: (artisanId: string) => void;
  onNavigate: (view: ViewMode) => void;
}

export function ArtisansDirectoryView({
  artisans,
  products,
  onFilterByArtisan,
  onNavigate,
}: ArtisansDirectoryViewProps) {
  const activeArtisans = artisans.filter((a) => a.status === 'active');

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-stone-200">
        <div>
          <p className="text-xs font-medium text-zinc-500 mb-2">
            Verified Rural Guilds &amp; Independent Makers
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900 tracking-tight text-balance">
            Artisan Workshops
          </h1>
          <p className="text-sm text-zinc-600 mt-2 max-w-xl">
            Every workshop listed on Karigar Collective manages its own pricing, craft provenance, and inventory directly without middlemen.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('artisan-portal')}
          className="px-4 py-2.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          Register Your Workshop
        </button>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
        {activeArtisans.map((artisan) => {
          const itemCount = products.filter(
            (p) =>
              p.artisanId === artisan.id &&
              p.status === 'available' &&
              getProductPricing(p).effectivePrice < 500
          ).length;

          return (
            <article
              key={artisan.id}
              className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 mb-2">
                  <span>{artisan.craftSpecialty}</span>
                  <span className="font-mono tabular-nums">{itemCount} crafts</span>
                </div>

                <h2 className="font-display text-xl font-semibold text-zinc-900">
                  {artisan.studioName}
                </h2>
                <p className="text-xs font-medium text-zinc-700 mt-1">
                  Led by {artisan.artisanName}
                </p>

                <div className="flex items-center gap-1.5 text-xs text-zinc-500 mt-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {artisan.village}, {artisan.district}, {artisan.state}
                  </span>
                </div>

                <p className="text-sm text-zinc-600 leading-relaxed mt-4">
                  {artisan.bio}
                </p>
              </div>

              <div className="pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => onFilterByArtisan(artisan.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] hover:underline"
                >
                  <span>Browse {artisan.studioName} crafts</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
