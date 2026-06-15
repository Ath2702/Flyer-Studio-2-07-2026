-- Split template browsing taxonomy into offer/campaign type and product category.
-- The legacy `category` column stays in place for backward compatibility.

alter table templates
  add column if not exists campaign_type text,
  add column if not exists campaign_label text,
  add column if not exists primary_product_category text,
  add column if not exists product_categories text[] default '{}',
  add column if not exists occasion_key text,
  add column if not exists occasion_label text;

update templates as t
set
  campaign_type = v.campaign_type,
  campaign_label = v.campaign_label,
  primary_product_category = v.primary_product_category,
  product_categories = v.product_categories,
  occasion_key = v.occasion_key,
  occasion_label = v.occasion_label
from (
  values
    ('beauty-hygiene-flash-deals', 'flash-sale', 'Flash Sale', 'beauty-personal-care', array['beauty-personal-care','bathroom-hygiene']::text[], null, null),
    ('hygiene-care-power-deals', 'special-offer', 'Special Offer', 'bathroom-hygiene', array['bathroom-hygiene','beauty-personal-care']::text[], null, null),
    ('hygiene-care-mega-savings', 'special-offer', 'Special Offer', 'bathroom-hygiene', array['bathroom-hygiene','beauty-personal-care']::text[], null, null),
    ('mens-grooming-premium-deals', 'special-offer', 'Special Offer', 'mens-grooming', array['mens-grooming','beauty-personal-care']::text[], null, null),
    ('daily-staples-super-sale', 'daily-offer', 'Daily Offer', 'staples', array['staples','general-grocery']::text[], null, null),
    ('daily-staples-stock-up-sale', 'monthly-stock-up', 'Monthly Stock-Up', 'staples', array['staples','general-grocery']::text[], null, null),
    ('daily-staples-family-stock-up', 'monthly-stock-up', 'Monthly Stock-Up', 'staples', array['staples','general-grocery']::text[], null, null),
    ('weekend-big-deals', 'weekend-offer', 'Weekend Offer', 'general-grocery', array['general-grocery','staples','snacks-namkeen']::text[], null, null),
    ('weekend-big-basket-deals', 'weekend-offer', 'Weekend Offer', 'general-grocery', array['general-grocery','staples','snacks-namkeen']::text[], null, null),
    ('weekend-grocery-mega-savings', 'weekend-offer', 'Weekend Offer', 'general-grocery', array['general-grocery','staples']::text[], null, null),
    ('weekend-grocery-family-savings', 'weekend-offer', 'Weekend Offer', 'general-grocery', array['general-grocery','staples']::text[], null, null),
    ('cooking-oil-value-sale', 'special-offer', 'Special Offer', 'cooking-oil-ghee', array['cooking-oil-ghee']::text[], null, null),
    ('cooking-oil-ghee-value-sale', 'special-offer', 'Special Offer', 'cooking-oil-ghee', array['cooking-oil-ghee']::text[], null, null),
    ('cooking-oil-ghee-mega-value', 'special-offer', 'Special Offer', 'cooking-oil-ghee', array['cooking-oil-ghee']::text[], null, null),
    ('masala-magic-mega-deals', 'special-offer', 'Special Offer', 'masala-spices', array['masala-spices','staples']::text[], null, null),
    ('kitchen-essentials-stock-up-sale', 'monthly-stock-up', 'Monthly Stock-Up', 'staples', array['staples','cooking-oil-ghee','masala-spices','general-grocery']::text[], null, null),
    ('dairy-breakfast-saver', 'daily-offer', 'Daily Offer', 'dairy-breakfast', array['dairy-breakfast']::text[], null, null),
    ('tea-time-biscuit-deals', 'daily-offer', 'Daily Offer', 'tea-biscuits', array['tea-biscuits','snacks-namkeen']::text[], null, null),
    ('laundry-power-detergent-deals', 'special-offer', 'Special Offer', 'laundry-care', array['laundry-care']::text[], null, null),
    ('home-clean-power-deals', 'special-offer', 'Special Offer', 'home-cleaning', array['home-cleaning','kitchen-cleaning','toilet-cleaning']::text[], null, null),
    ('summer-coolers-refresh-deals', 'seasonal-offer', 'Seasonal Offer', 'beverages-coolers', array['beverages-coolers']::text[], 'summer', 'Summer'),
    ('monsoon-mega-savings', 'seasonal-offer', 'Seasonal Offer', 'general-grocery', array['general-grocery','seasonal-offer']::text[], 'monsoon', 'Monsoon'),
    ('rain-ready-savings', 'seasonal-offer', 'Seasonal Offer', 'general-grocery', array['general-grocery','seasonal-offer']::text[], 'monsoon', 'Monsoon'),
    ('rain-rush-savings', 'seasonal-offer', 'Seasonal Offer', 'general-grocery', array['general-grocery','seasonal-offer']::text[], 'monsoon', 'Monsoon'),
    ('festive-grocery-bonanza', 'festival-offer', 'Festival Offer', 'general-grocery', array['general-grocery','staples','snacks-namkeen']::text[], null, null),
    ('festive-savings-bonanza', 'festival-offer', 'Festival Offer', 'general-grocery', array['general-grocery','staples']::text[], null, null),
    ('flash-sale-limited-time', 'flash-sale', 'Flash Sale', 'general-grocery', array['general-grocery']::text[], null, null)
) as v(slug, campaign_type, campaign_label, primary_product_category, product_categories, occasion_key, occasion_label)
where t.slug = v.slug;
