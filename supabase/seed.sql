insert into templates (slug, name, description, category, tags, product_slots, supports_grid_edit, is_pro, badges, sort_order)
values
('weekend-big-deals','Weekend Big Deals','Bold red and gold 3x2 grid','weekend-offer','{trending,weekend}',6,true,false,'{hot}',1),
('festival-mega-sale','Festival Mega Sale','Gold and maroon festival flyer','festival','{festival,trending}',4,true,false,'{hot,trending}',2),
('fresh-today','Fresh Today','Green daily-fresh layout','best-picks','{fresh,daily}',8,true,false,'{new}',3),
('weekly-essentials','Weekly Essentials','Clean white essentials flyer','weekend-offer','{weekly}',12,true,false,'{}',4),
('single-hero','Single Hero Deal','One XL product flyer','limited-time','{hero,deal}',1,true,false,'{hot}',5),
('combo-pack','Combo Pack','Three product bundle','combo-offer','{combo,bundle}',3,true,false,'{trending}',6),
('one-grab-many-smiles','One Grab Many Smiles','Yellow snack-led flyer','best-picks','{trending,snacks}',10,true,false,'{hot,trending}',7),
('refresh-your-cart','Refresh Your Cart','Orange weekend basket flyer','weekend-offer','{trending}',8,true,false,'{hot,trending}',8),
('beyond-the-basics','Beyond the Basics','Sky premium grocery flyer','trending','{trending}',6,true,false,'{hot,trending}',9),
('fish-so-fresh','Fish So Fresh','Seafood flyer','best-picks','{seafood,trending}',4,true,false,'{hot}',10),
('mobile-mania','Mobile Mania','Counter electronics flyer','limited-time','{electronics}',6,true,false,'{hot,trending}',11),
('double-the-delight','Double The Delight','Half-price combo flyer','combo-offer','{combo}',4,true,false,'{hot,trending}',12)
on conflict (slug) do nothing;
