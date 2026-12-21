-- Отзывы как цитаты (21.12.2026, уже применено к базе):
-- у отзыва может быть текст на таджикском, короткая цитата-заголовок (RU/TJ), фото и видео.
alter table public.app_reviews add column if not exists text_tj text;
alter table public.app_reviews add column if not exists photo text;
alter table public.app_reviews add column if not exists video text;
alter table public.app_reviews add column if not exists short text;
alter table public.app_reviews add column if not exists short_tj text;
-- app_catalog().reviews теперь отдаёт textTj, short, shortTj, video и av = coalesce(photo, app_av(student_id)).
