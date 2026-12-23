import { describe, expect, it } from 'vitest';
import { initialCart, openingCart, divisions, locationData, districtsFor, areasFor, delivery, deliveryChargeConfig, totals, clampQuantity, validateCoupon, validPhone, validateAddress, blankAddress, orderId, isCart, isAddress, normalizeAddress, readStorage, writeStorage } from '@/features/checkout/model';

const firstProduct = initialCart.find(p=>p.id==='1');
if (!firstProduct) throw new Error('Required demonstration product missing');
const lawnProduct = firstProduct;

const addr = (division:string, district:string) => ({division, district});
const coveredDistrict = (division:string) => {
 const district = districtsFor(division).find(item=>!deliveryChargeConfig.unavailableDistricts.includes(item));
 if (!district) throw new Error(`No covered sample district in ${division}`);
 return district;
};

describe('Checkout business rules',()=>{
 it('opens an empty saved cart with the three initial products selected',()=>{const cart=openingCart([]);expect(cart.map(p=>p.id)).toEqual(['1','2','3']);expect(cart.every(p=>p.selected)).toBe(true);expect(totals(cart,addr('',''),null).subtotal).toBe(3650);});
 it('preserves nonempty saved cart quantities and selections on opening',()=>{const cart=openingCart([{...lawnProduct,quantity:4,selected:false}]);expect(cart).toHaveLength(1);expect(cart[0]?.quantity).toBe(4);expect(cart[0]?.selected).toBe(false);});
 it('contains all 8 divisions and 64 districts with 509 upazilas plus Dhaka neighborhoods',()=>{expect(divisions).toHaveLength(8);expect(Object.values(locationData).flatMap(Object.keys)).toHaveLength(64);expect(Object.values(locationData).flatMap(Object.values).flat()).toHaveLength(509);for(const d of divisions)for(const district of districtsFor(d))expect(areasFor(d,district).length).toBeGreaterThan(1);});
 it('charges 80 inside Dhaka city with 2–3 days',()=>{const quote=delivery(addr('Dhaka','Dhaka'));expect(quote.fee).toBe(80);expect(quote.available).toBe(true);expect(quote.estimate).toContain('2–3');expect(districtsFor('Dhaka')).toContain('Tangail');expect(totals(initialCart,addr('Dhaka','Dhaka'),null).shipping).toBe(80);});
 it('charges 120 for the rest of the Dhaka division with 2–3 days',()=>{const quote=delivery(addr('Dhaka','Gazipur'));expect(quote.fee).toBe(120);expect(quote.available).toBe(true);expect(quote.estimate).toContain('2–3');expect(totals(initialCart,addr('Dhaka','Gazipur'),null).shipping).toBe(120);});
 it('charges 150 for each of the other seven divisions with 3–7 days',()=>{for(const d of divisions.filter(d=>d!=='Dhaka')){const quote=delivery(addr(d,coveredDistrict(d)));expect(quote.fee).toBe(150);expect(quote.available).toBe(true);expect(quote.estimate).toContain('3–7');}});
 it('charges zero and blocks checkout before a valid division or district is selected',()=>{expect(delivery(addr('','')).fee).toBe(0);expect(delivery(addr('invalid','invalid')).fee).toBe(0);expect(delivery(addr('Dhaka','')).available).toBe(false);});
 it('blocks the three sample zones that have no delivery coverage',()=>{for(const district of deliveryChargeConfig.unavailableDistricts){const quote=delivery(addr('Chattogram',district));expect(quote.fee).toBe(0);expect(quote.available).toBe(false);}});
 it('initial prices are 2350, 850 and 450 and all products are selected',()=>{expect(initialCart.map(p=>p.price)).toEqual([2350,850,450]);expect(initialCart.every(p=>p.selected)).toBe(true);expect(totals(initialCart,addr('',''),null).subtotal).toBe(3650);});
 it('includes only selected quantities in the subtotal and count',()=>{const cart=initialCart.map((p,i)=>({...p,selected:i===1,quantity:2}));expect(totals(cart,addr('Dhaka','Dhaka'),null)).toEqual({subtotal:1700,count:2,shipping:80,discount:0,total:1780});});
 it('quantity is an integer between 1 and 20',()=>{expect(clampQuantity(0)).toBe(1);expect(clampQuantity(21)).toBe(20);expect(clampQuantity(3.5)).toBe(3);});
 it('SHOLOK10 discounts selected subtotal by 10% and updates with quantity',()=>{expect(totals(initialCart,addr('Dhaka','Dhaka'),'SHOLOK10').discount).toBe(365);expect(totals([{...lawnProduct,quantity:2}],addr('Dhaka','Dhaka'),'SHOLOK10').discount).toBe(470);});
 it('SAVE100 is capped at subtotal and cannot make the total negative',()=>{expect(totals(initialCart,addr('',''),'SAVE100').discount).toBe(100);expect(totals([{...lawnProduct,price:50}],addr('',''),'SAVE100').total).toBe(0);});
 it('validates coupons case-insensitively and rejects empty, invalid and no selection',()=>{expect(validateCoupon(' sholok10 ',true).coupon).toBe('SHOLOK10');expect(validateCoupon('save100',true).coupon).toBe('SAVE100');expect(validateCoupon('',true).valid).toBe(false);expect(validateCoupon('bad',true).valid).toBe(false);expect(validateCoupon('SAVE100',false).valid).toBe(false);});
 it('accepts Bangladesh local, +880 and 880 mobile formats only',()=>{for(const p of ['01712345678','+8801712345678','8801712345678'])expect(validPhone(p)).toBe(true);for(const p of ['01212345678','017123','+11712345678'])expect(validPhone(p)).toBe(false);});
 it('requires a valid address and rejects district or area from another division',()=>{expect(Object.keys(validateAddress(blankAddress))).toEqual(['fullName','phone','division','district','area','street']);const a={...blankAddress,fullName:'Ayesha Rahman',phone:'01712345678',division:'Dhaka',district:'Dhaka',area:'Savar',street:'House 12'};expect(validateAddress(a)).toEqual({});expect(validateAddress({...a,district:'Sylhet'}).district).toBeDefined();expect(validateAddress({...a,area:'Other Area'}).otherArea).toBeDefined();});
 it('accepts legacy saved addresses and normalizes them without a postcode field',()=>{const legacy={...blankAddress,fullName:'Ayesha Rahman',phone:'01712345678',division:'Dhaka',district:'Dhaka',area:'Dhanmondi',street:'House 18',postcode:'1209'};expect(isAddress(legacy)).toBe(true);expect(normalizeAddress(legacy)).not.toHaveProperty('postcode');expect(blankAddress).not.toHaveProperty('postcode');});
 it('creates a persistent date-prefixed unique sequential order ID',()=>{const day=new Date(2026,10,13);expect(orderId([],day)).toBe('SHL-20261113-000001');expect(orderId([{id:'SHL-20261113-000125'}],day)).toBe('SHL-20261113-000126');});
 it('restores versioned storage and safely falls back for corrupt or invalid cart data',()=>{writeStorage('checkout_test',initialCart);expect(readStorage('checkout_test',[],isCart)).toHaveLength(3);localStorage.setItem('checkout_test','broken');expect(readStorage('checkout_test',[],isCart)).toEqual([]);expect(isCart([{...lawnProduct,quantity:21}])).toBe(false);localStorage.removeItem('checkout_test');});
});
