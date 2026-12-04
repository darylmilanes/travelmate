// Fixed-date Philippine holidays; movable and proclamation-specific dates are not inferred.
const fixed={'01-01':'New Year’s Day','04-09':'Araw ng Kagitingan','05-01':'Labor Day','06-12':'Independence Day','08-21':'Ninoy Aquino Day','11-01':'All Saints’ Day','11-30':'Bonifacio Day','12-08':'Immaculate Conception','12-25':'Christmas Day','12-30':'Rizal Day','12-31':'Last day of the year'};
export function holiday(key){return fixed[key.slice(5)]||''}
