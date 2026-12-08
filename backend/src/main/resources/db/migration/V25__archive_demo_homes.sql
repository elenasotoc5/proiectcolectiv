UPDATE homes AS home
SET archived = TRUE
FROM users AS owner,
     (VALUES
         ('elena.popescu@lifeswap.com', 'Sunlit Bohemian Loft near Central Park', 'Strada Gheorghe Sincai 12'),
         ('alex.andrei@lifeswap.com', 'Modern Mountain View Apartment in Medieval Center', 'Strada Republicii 45'),
         ('sophie.martin@lifeswap.com', 'Art Deco Studio on Calea Victoriei', 'Calea Victoriei 102, Apt 14'),
         ('matei.ionescu@lifeswap.com', 'Cozy Historic Townhouse in Lower Town', 'Strada Turnului 8'),
         ('clara.novak@lifeswap.com', 'Green Oasis Penthouse overlooking Bega River', 'Bulevardul Vasile Parvan 18')
     ) AS demo(email, title, address)
WHERE home.owner_id = owner.id
  AND owner.email = demo.email
  AND home.title = demo.title
  AND home.address = demo.address
  AND home.archived = FALSE;
