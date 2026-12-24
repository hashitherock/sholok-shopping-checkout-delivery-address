import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { MapPin, ShoppingBag, Truck, CreditCard, Home, Building2, Minus, Plus, ArrowRight, ShieldCheck, CircleHelp, Check, X, Banknote, BookUser, Pencil, Trash2, Star, PlusCircle, PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { initialCart, openingCart, blankAddress, sampleAddressBook, divisions, districtsFor, areasFor, delivery, totals, money, paymentNames, validateAddress, validateCoupon, clampQuantity, orderId, keys, readStorage, writeStorage, removeStorage, isCart, isAddress, isOrders, isSavedAddresses, normalizeAddress, type Product, type Address, type SavedAddress, type Payment, type Coupon, type Order } from './model';

function Section({icon,title,subtitle,children,extra}: {icon:ReactNode;title:ReactNode;subtitle?:string;children:ReactNode;extra?:ReactNode}) {
 return <section className="panel"><div className="section-heading"><span className="section-icon">{icon}</span><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{extra}</div>{children}</section>;
}

function Modal({open,onClose,title,children,className=''}: {open:boolean;onClose:()=>void;title:string;children:ReactNode;className?:string}) {
 return <Dialog.Root open={open} onOpenChange={value=>{if(!value)onClose();}}><Dialog.Portal><Dialog.Overlay className="modal-backdrop"/><Dialog.Content className={`success-modal ${className}`} aria-describedby={undefined}><Dialog.Title className="modal-title">{title}</Dialog.Title>{children}<Dialog.Close asChild><Button variant="control" size="icon" className="modal-close" aria-label="Close"><X/></Button></Dialog.Close></Dialog.Content></Dialog.Portal></Dialog.Root>;
}

function AddressEditor({value,onChange,errors,prefix}: {value:Address;onChange:(value:Address,key:keyof Address)=>void;errors:Partial<Record<keyof Address,string>>;prefix:string}) {
 function update(key:keyof Address,next:string) {
  onChange({...value,[key]:next,...(key==='division'?{district:'',area:'',otherArea:''}:key==='district'?{area:'',otherArea:''}:{})},key);
 }
 function textField(key:'fullName'|'phone'|'street'|'landmark'|'otherArea'|'notes',label:string,placeholder:string,optional=false,textarea=false) {
  const id=`${prefix}-${key}`;
  return <label className={`field ${optional?'full':''}`} htmlFor={id}><span>{label} {optional?<em>(Optional)</em>:<b>*</b>}</span>{textarea?<textarea id={id} value={value[key]} rows={2} placeholder={placeholder} maxLength={300} aria-invalid={!!errors[key]} onChange={event=>update(key,event.target.value)}/>:<input id={id} value={value[key]} placeholder={placeholder} required={!optional} maxLength={key==='fullName'?100:key==='phone'?20:key==='street'?250:key==='landmark'?150:100} inputMode={key==='phone'?'tel':undefined} autoComplete={key==='fullName'?'name':key==='phone'?'tel':key==='street'?'street-address':undefined} aria-invalid={!!errors[key]} aria-describedby={errors[key]?`${id}-error`:undefined} onChange={event=>update(key,event.target.value)}/>} {key==='phone'&&!errors[key]&&<small>Use a Bangladesh mobile number, such as 01712345678.</small>}{errors[key]&&<small className="field-error" id={`${id}-error`} role="alert">{errors[key]}</small>}</label>;
 }
 function dropdown(key:'division'|'district'|'area',label:string,values:string[],placeholder:string,disabled=false) {
  const id=`${prefix}-${key}`;
  return <label className="field" htmlFor={id}><span>{label} <b>*</b></span><select id={id} value={value[key]} required disabled={disabled} aria-invalid={!!errors[key]} aria-describedby={errors[key]?`${id}-error`:undefined} onChange={event=>update(key,event.target.value)}><option value="">{placeholder}</option>{values.map(option=><option key={option}>{option}</option>)}</select>{errors[key]&&<small className="field-error" id={`${id}-error`} role="alert">{errors[key]}</small>}</label>;
 }
 return <div className="address-editor"><div className="form-grid">
  {textField('fullName','Full name','Enter your full name')}{textField('phone','Mobile number','01XXXXXXXXX')}
  {dropdown('division','Division',divisions,'Select division')}{dropdown('district','District',districtsFor(value.division),value.division?'Select district':'Select division first',!value.division)}
  {dropdown('area','Area / Thana / Upazila',areasFor(value.division,value.district),value.district?'Select area / upazila':'Select district first',!value.district)}{value.area==='Other Area'&&textField('otherArea','Locality','Enter your area or locality')}
  {textField('street','Full delivery address','House, road, block or apartment')}
  {textField('landmark','Landmark','e.g. Near City Hospital',true)}{textField('notes','Delivery instructions','Any note for the delivery rider?',true,true)}
 </div><div className="address-bottom"><div><span className="mini-label">Address label</span><div className="address-labels">{(['Home','Office'] as const).map(label=><Button type="button" variant="control" key={label} className={`label-choice ${value.label===label?'selected':''}`} aria-pressed={value.label===label} onClick={()=>update('label',label)}>{label==='Home'?<Home/>:<Building2/>}{label}</Button>)}</div></div></div></div>;
}

function addressLines(address:Address) {
 const area=address.area==='Other Area'?address.otherArea:address.area;
 return [address.street,area,address.district,address.division].filter(Boolean).join(', ');
}

const progressLabels=['Cart','Delivery','Payment','Review','Complete'] as const;
function paymentInstruction(payment:Payment) {
 if(payment==='bkash')return 'Your bKash payment instructions will be shown after order placement.';
 if(payment==='nagad')return 'Your Nagad payment instructions will be shown after order placement.';
 if(payment==='online')return 'Your card payment instructions will be shown after order placement.';
 return 'Pay the delivery rider when your order arrives.';
}

function AddressCard({address,selected=false,radioName,onSelect,actions}: {address:SavedAddress;selected?:boolean;radioName?:string;onSelect?:()=>void;actions?:ReactNode}) {
 return <article className={`saved-address-card ${selected?'is-selected':''}`}>
  {onSelect&&<label className="address-radio"><input type="radio" name={radioName} checked={selected} onChange={onSelect} aria-label={`Select address for ${address.fullName}`}/></label>}
  <div className="saved-address-copy"><div className="saved-address-title"><strong>{address.fullName}</strong>{address.isDefault&&<span className="default-badge"><Star size={12} fill="currentColor"/>Default</span>}<span className="address-label-badge">{address.label}</span></div><p>{address.phone}</p><p>{addressLines(address)}</p>{address.landmark&&<small>Landmark: {address.landmark}</small>}{address.notes&&<small>Delivery note: {address.notes}</small>}</div>
  {actions&&<div className="saved-address-actions">{actions}</div>}
 </article>;
}

export default function Checkout() {
 const [cart,setCart]=useState<Product[]>(initialCart);
 const [addressBook,setAddressBook]=useState<SavedAddress[]>(sampleAddressBook);
 const [address,setAddress]=useState<Address>(blankAddress);
 const [selectedAddressId,setSelectedAddressId]=useState<string|null>(null);
 const [selectionCandidate,setSelectionCandidate]=useState<string|null>(null);
 const [payment,setPayment]=useState<Payment>('cod');
 const [saveAddress,setSaveAddress]=useState(true);
 const [coupon,setCoupon]=useState<Coupon>(null);
 const [couponInput,setCouponInput]=useState('');
 const [couponMessage,setCouponMessage]=useState('');
 const [couponError,setCouponError]=useState(false);
 const [orders,setOrders]=useState<Order[]>([]);
 const [confirmed,setConfirmed]=useState<Order|null>(null);
 const [info,setInfo]=useState<'terms'|'privacy'|'support'|null>(null);
 const [errors,setErrors]=useState<Partial<Record<keyof Address,string>>>({});
 const [orderError,setOrderError]=useState('');
 const [storageWarning,setStorageWarning]=useState(false);
 const [ready,setReady]=useState(false);
 const [processing,setProcessing]=useState(false);
 const processingRef=useRef(false);
 const [progressStep,setProgressStep]=useState(1);
 const [selectionOpen,setSelectionOpen]=useState(false);
 const [addOpen,setAddOpen]=useState(false);
 const [editOpen,setEditOpen]=useState(false);
 const [bookOpen,setBookOpen]=useState(false);
 const [deleteId,setDeleteId]=useState<string|null>(null);
 const [draft,setDraft]=useState<Address>(blankAddress);
 const [editId,setEditId]=useState<string|null>(null);
 const [draftErrors,setDraftErrors]=useState<Partial<Record<keyof Address,string>>>({});
 const [draftSave,setDraftSave]=useState(true);
 const allRef=useRef<HTMLInputElement>(null);

 useEffect(()=>{
  const legacy=readStorage(keys.address,blankAddress,isAddress);
  let initialBook=readStorage(keys.addressBook,sampleAddressBook,isSavedAddresses);
  try {
   if(localStorage.getItem(keys.addressBook)===null&&legacy.fullName.trim()&&Object.keys(validateAddress(legacy)).length===0)initialBook=[{...legacy,id:'legacy-address',isDefault:true}];
  } catch {/* Browser storage may be unavailable. */}
  const selected=readStorage<string|null>(keys.selectedAddress,null,value=>value===null||typeof value==='string');
  initialBook=initialBook.map(item=>({...normalizeAddress(item),id:item.id,isDefault:item.isDefault}));
  const preferred=initialBook.find(item=>item.id===selected)??initialBook.find(item=>item.isDefault)??initialBook[0];
  setAddressBook(initialBook);
  setSelectedAddressId(preferred?.id??null);
  setAddress(preferred?normalizeAddress(preferred):blankAddress);
  const restored=openingCart(readStorage(keys.cart,initialCart,isCart));setCart(restored);
  const prefs=readStorage(keys.preferences,{payment:'cod' as Payment,saveAddress:true},value=>!!value&&typeof value==='object'&&'payment' in value&&typeof value['payment']==='string'&&value['payment'] in paymentNames&&'saveAddress' in value&&typeof value['saveAddress']==='boolean');
  setPayment(prefs.payment);setSaveAddress(prefs.saveAddress);
  const code=readStorage<Coupon>(keys.coupon,null,value=>value===null||value==='SHOLOK10'||value==='SAVE100');
  if(restored.some(product=>product.selected)){setCoupon(code);setCouponInput(code??'');}
  setOrders(readStorage<Order[]>(keys.orders,[],isOrders));setReady(true);
 },[]);

 useEffect(()=>{
  if(!ready)return;
  const ok=writeStorage(keys.cart,cart)&&writeStorage(keys.preferences,{payment,saveAddress})&&writeStorage(keys.coupon,coupon)&&writeStorage(keys.addressBook,addressBook)&&writeStorage(keys.selectedAddress,selectedAddressId);
  setStorageWarning(!ok);
  removeStorage(keys.address);
 },[cart,payment,saveAddress,coupon,addressBook,selectedAddressId,ready]);

 const selected=cart.filter(product=>product.selected);
 const calc=totals(cart,address,coupon);
 const shipping=delivery(address);
 const defaultAddress=addressBook.find(item=>item.isDefault);
 useEffect(()=>{if(allRef.current)allRef.current.indeterminate=selected.length>0&&selected.length<cart.length;},[selected.length,cart.length]);

 function updateCheckoutAddress(key:keyof Address,value:string) {
  setAddress(current=>({...current,[key]:value,...(key==='division'?{district:'',area:'',otherArea:''}:key==='district'?{area:'',otherArea:''}:{})}));
  const cleared:(keyof Address)[]=key==='division'?['division','district','area','otherArea']:key==='district'?['district','area','otherArea']:[key];
  setErrors(current=>{const next={...current};for(const field of cleared)next[field]=undefined;return next;});setOrderError('');setProgressStep(1);
 }
 function updateDraft(value:Address,key:keyof Address) {
  setDraft(value);
  const cleared:(keyof Address)[]=key==='division'?['division','district','area','otherArea']:key==='district'?['district','area','otherArea']:[key];
  setDraftErrors(current=>{const next={...current};for(const field of cleared)next[field]=undefined;return next;});
 }
 function updateProduct(id:string,change:Partial<Product>){setCart(items=>items.map(product=>product.id===id?{...product,...change}:product));setOrderError('');}
 function applyCoupon(){const result=validateCoupon(couponInput,selected.length>0);setCoupon(result.coupon);setCouponError(!result.valid);setCouponMessage(result.message);if(result.valid)setCouponInput(result.coupon??'');}
 function startAddAddress(){setDraft(blankAddress);setDraftErrors({});setDraftSave(true);setAddOpen(true);}
 function startEditAddress(item:SavedAddress){setBookOpen(false);setDraft(normalizeAddress(item));setDraftErrors({});setDraftSave(true);setEditId(item.id);setEditOpen(true);}
 function saveDraft(event:FormEvent,editing:boolean){
  event.preventDefault();const found=validateAddress(draft);setDraftErrors(found);
  const first=Object.keys(found)[0];if(first){document.getElementById(`address-${first}`)?.focus();return;}
  if(editing&&editId){
   const updated=addressBook.map(item=>item.id===editId?{...draft,id:item.id,isDefault:item.isDefault}:item);
   setAddressBook(updated);if(selectedAddressId===editId)setAddress(normalizeAddress(draft));setEditOpen(false);setEditId(null);
  } else {
   const newId=crypto.randomUUID();const newItem:SavedAddress={...draft,id:newId,isDefault:addressBook.length===0};
   if(draftSave){setAddressBook(items=>[...items,newItem]);setSelectedAddressId(newId);}else setSelectedAddressId(null);
   setAddress(normalizeAddress(draft));setErrors({});setOrderError('');setAddOpen(false);
  }
 }
 function setDefault(id:string){setAddressBook(items=>items.map(item=>({...item,isDefault:item.id===id})));}
 function deleteAddress(id:string){
  const deleting=addressBook.find(item=>item.id===id);if(!deleting)return;
  let remaining=addressBook.filter(item=>item.id!==id);
  if(deleting.isDefault&&remaining.length>0)remaining=remaining.map((item,index)=>({...item,isDefault:index===0}));
  setAddressBook(remaining);
  if(selectedAddressId===id){const next=remaining.find(item=>item.isDefault)??remaining[0];setSelectedAddressId(next?.id??null);setAddress(next?normalizeAddress(next):blankAddress);setErrors({});}
  setDeleteId(null);setBookOpen(true);
 }
 function chooseAddress(id:string|null=selectionCandidate){
  if(!id)return;const chosen=addressBook.find(item=>item.id===id);if(!chosen)return;
  setSelectedAddressId(chosen.id);setAddress(normalizeAddress(chosen));setSelectionOpen(false);setErrors({});setOrderError('');setProgressStep(1);
 }
 async function submit(event:FormEvent){
  event.preventDefault();if(processingRef.current)return;const found=validateAddress(address);setErrors(found);const first=Object.keys(found)[0];
  if(first){document.getElementById(`checkout-${first}`)?.focus();document.getElementById(`checkout-${first}`)?.scrollIntoView({behavior:'smooth',block:'center'});return;}
  if(!shipping.available){setOrderError('Delivery is not available for this address. Choose another covered area to continue.');return;}
  if(!selected.length){setOrderError('Select at least one product to continue.');document.getElementById('order-items')?.scrollIntoView({behavior:'smooth',block:'center'});return;}
  if(selected.some(product=>product.quantity<1||product.quantity>20||!Number.isInteger(product.quantity))||!(payment in paymentNames)){setOrderError('Please check your quantities and payment method.');return;}
  processingRef.current=true;setProgressStep(3);setProcessing(true);
  try {
   await new Promise<void>(resolve=>window.setTimeout(resolve,450));
   const latest=totals(cart,address,coupon);const previous=readStorage<Order[]>(keys.orders,orders,isOrders);
   const order:Order={id:orderId(previous),date:new Date().toISOString(),address:normalizeAddress(address),products:selected.map(product=>({...product})),payment,coupon,status:'Simulated',...latest};
   const remaining=cart.filter(product=>!product.selected);const nextOrders=[order,...previous];
   if(!writeStorage(keys.orders,nextOrders)){setStorageWarning(true);setOrderError('Your browser could not save this order. Enable browser storage or free some space and try again.');return;}
   if(addressBook.length===0&&saveAddress){const firstAddress:SavedAddress={...address,id:crypto.randomUUID(),isDefault:true};setAddressBook([firstAddress]);setSelectedAddressId(firstAddress.id);}
   setOrders(nextOrders);setCart(remaining);writeStorage(keys.cart,remaining);setCoupon(null);setCouponInput('');setCouponMessage('');setConfirmed(order);setProgressStep(4);
  } finally {processingRef.current=false;setProcessing(false);}
 }

 return <>
  <header className="site-header"><div className="header-inner"><a className="brand-wordmark" href="/" aria-label="SHOLOK home">SHOLOK</a><Button type="button" variant="control" className="account-address-link" onClick={()=>setBookOpen(true)}><BookUser size={18}/>My Address Book</Button></div></header>
  <main className="page-shell"><div className="page-heading"><div><h1>Checkout</h1><p className="subtitle">Review your order and enter your delivery details.</p></div></div>
   <nav className="checkout-progress" aria-label="Checkout progress"><ol>{progressLabels.map((label,index)=><li key={label} className={`progress-step ${index<progressStep?'is-complete':index===progressStep?'is-current':'is-upcoming'}`} aria-current={index===progressStep?'step':undefined}><span className="progress-marker" aria-hidden="true">{index<progressStep?<Check size={14}/>:index+1}</span><span>{label}</span></li>)}</ol></nav>
   {storageWarning&&<p className="notice" role="alert">Browser storage is unavailable. Changes may not survive a refresh.</p>}
   <form noValidate onSubmit={submit}><div className="checkout-layout"><div className="main-column">
    <Section icon={<MapPin/>} title="Delivery Address" subtitle="Choose where your order should be delivered." extra={<span className="required-note">* Required fields</span>}>
     {addressBook.length>0?<div className="checkout-address-choice"><AddressCard address={{...address,id:selectedAddressId??'checkout-address',isDefault:!!defaultAddress&&selectedAddressId===defaultAddress.id} as SavedAddress}/><div className="address-card-controls">{addressBook.length>1&&<Button type="button" variant="control" className="text-action" onClick={()=>{setSelectionCandidate(selectedAddressId??defaultAddress?.id??addressBook[0]?.id??null);setSelectionOpen(true);}}>Change address</Button>}<Button type="button" variant="control" className="text-action" onClick={startAddAddress}><PlusCircle size={16}/>Add new address</Button><Button type="button" variant="control" className="text-action" onClick={()=>setBookOpen(true)}><BookUser size={16}/>Manage address book</Button></div></div>
     :<><div className="form-grid">{/* For a first-time customer, the address form remains directly on checkout. */}
      <label className="field" htmlFor="checkout-fullName"><span>Full name <b>*</b></span><input id="checkout-fullName" value={address.fullName} required maxLength={100} placeholder="Enter your full name" autoComplete="name" aria-invalid={!!errors.fullName} onChange={event=>updateCheckoutAddress('fullName',event.target.value)}/>{errors.fullName&&<small className="field-error" role="alert">{errors.fullName}</small>}</label>
      <label className="field" htmlFor="checkout-phone"><span>Mobile number <b>*</b></span><input id="checkout-phone" value={address.phone} required maxLength={20} placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel" aria-invalid={!!errors.phone} onChange={event=>updateCheckoutAddress('phone',event.target.value)}/>{errors.phone&&<small className="field-error" role="alert">{errors.phone}</small>}</label>
      <label className="field" htmlFor="checkout-division"><span>Division <b>*</b></span><select id="checkout-division" value={address.division} required aria-invalid={!!errors.division} aria-describedby={errors.division?'checkout-division-error':undefined} onChange={event=>updateCheckoutAddress('division',event.target.value)}><option value="">Select division</option>{divisions.map(item=><option key={item}>{item}</option>)}</select>{errors.division&&<small className="field-error" id="checkout-division-error" role="alert">{errors.division}</small>}</label>
      <label className="field" htmlFor="checkout-district"><span>District <b>*</b></span><select id="checkout-district" disabled={!address.division} required value={address.district} aria-invalid={!!errors.district} aria-describedby={errors.district?'checkout-district-error':undefined} onChange={event=>updateCheckoutAddress('district',event.target.value)}><option value="">{address.division?'Select district':'Select division first'}</option>{districtsFor(address.division).map(item=><option key={item}>{item}</option>)}</select>{errors.district&&<small className="field-error" id="checkout-district-error" role="alert">{errors.district}</small>}</label>
      <label className="field" htmlFor="checkout-area"><span>Area / Thana / Upazila <b>*</b></span><select id="checkout-area" disabled={!address.district} required value={address.area} aria-invalid={!!errors.area} aria-describedby={errors.area?'checkout-area-error':undefined} onChange={event=>updateCheckoutAddress('area',event.target.value)}><option value="">{address.district?'Select area / upazila':'Select district first'}</option>{areasFor(address.division,address.district).map(item=><option key={item}>{item}</option>)}</select>{errors.area&&<small className="field-error" id="checkout-area-error" role="alert">{errors.area}</small>}</label>
      {address.area==='Other Area'&&<label className="field" htmlFor="checkout-otherArea"><span>Locality <b>*</b></span><input id="checkout-otherArea" value={address.otherArea} required maxLength={100} aria-invalid={!!errors.otherArea} aria-describedby={errors.otherArea?'checkout-otherArea-error':undefined} onChange={event=>updateCheckoutAddress('otherArea',event.target.value)}/>{errors.otherArea&&<small className="field-error" id="checkout-otherArea-error" role="alert">{errors.otherArea}</small>}</label>}
      <label className="field" htmlFor="checkout-street"><span>Full delivery address <b>*</b></span><input id="checkout-street" value={address.street} required maxLength={250} placeholder="House, road, block or apartment" autoComplete="street-address" aria-invalid={!!errors.street} onChange={event=>updateCheckoutAddress('street',event.target.value)}/>{errors.street&&<small className="field-error" role="alert">{errors.street}</small>}</label>
      
     </div><div className="address-bottom"><label className="save-address"><input type="checkbox" checked={saveAddress} onChange={event=>setSaveAddress(event.target.checked)}/>Save this address to your Address Book</label></div></>}
    </Section>
    <div id="order-items"><Section icon={<ShoppingBag/>} title={<>Order Items <span className="count-pill">{calc.count} items</span></>} subtitle="Check the products and quantities in your order."><div className="items-selection-toolbar"><label className="select-all-label"><input ref={allRef} type="checkbox" checked={cart.length>0&&selected.length===cart.length} disabled={!cart.length} onChange={event=>setCart(items=>items.map(product=>({...product,selected:event.target.checked})))}/>Select all items</label><span>{selected.length} of {cart.length} products selected</span></div><div className="items-list">{cart.map(product=><article className={`item-row ${product.selected?'':'item-row-unselected'}`} key={product.id}><label className="item-select"><input type="checkbox" checked={product.selected} aria-label={`Select ${product.name}`} onChange={event=>updateProduct(product.id,{selected:event.target.checked})}/></label><img className="product-image" src={product.image} alt={product.name} width={768} height={1024} loading="lazy"/><div className="item-details"><h3>{product.name}</h3><p>Color: {product.color} <span>·</span> Size: {product.size}</p></div><div className="item-controls"><span className="unit-price">{money(product.price)} <small>/ item</small></span><div className="qty-control"><Button type="button" variant="control" size="icon" disabled={product.quantity<=1} aria-label={`Decrease quantity of ${product.name}`} onClick={()=>updateProduct(product.id,{quantity:clampQuantity(product.quantity-1)})}><Minus/></Button><span className="qty-value">{product.quantity}</span><Button type="button" variant="control" size="icon" disabled={product.quantity>=20} aria-label={`Increase quantity of ${product.name}`} onClick={()=>updateProduct(product.id,{quantity:clampQuantity(product.quantity+1)})}><Plus/></Button></div><Button type="button" variant="control" className="remove-item" onClick={()=>setCart(items=>items.filter(item=>item.id!==product.id))} aria-label={`Remove ${product.name}`}>Remove</Button></div></article>)}</div>{cart.length>0&&!selected.length&&<p className="notice">Select at least one product to continue.</p>}<div className="items-footer">{selected.length} selected products in this order</div>{orderError&&<p className="form-error" role="alert">{orderError}</p>}</Section></div>
    <Section icon={<Truck/>} title="Shipping Method"><div className={`shipping-summary ${!shipping.available?'shipping-unavailable':''}`} aria-live="polite"><span className="shipping-copy"><strong>Standard Delivery</strong><small>{shipping.estimate}</small></span><strong className="shipping-price">{address.district&&shipping.available?money(shipping.fee):'—'}</strong></div>{!shipping.available&&address.district&&<p className="delivery-error" role="alert">Delivery is not available in this sample zone. Choose another address before confirming.</p>}</Section>
    <Section icon={<CreditCard/>} title="Payment Method" subtitle="Select how you would like to pay."><div className="payment-options">{(Object.entries(paymentNames) as [Payment,string][]).map(([id,name])=><label key={id} className={`payment-option payment-${id} ${payment===id?'selected':''}`}><input type="radio" name="payment" value={id} checked={payment===id} onChange={()=>{setPayment(id);setProgressStep(2);}}/><span className={`payment-emoji ${id}`}>{id==='cod'?<Banknote/>:id==='online'?<CreditCard/>:id==='bkash'?'b':'N'}</span><span className="payment-copy"><strong>{name}</strong><small>{id==='cod'?'Pay when your order arrives':id==='online'?'Debit or credit card':'Mobile financial service'}</small></span><span className="radio-mark"/></label>)}</div><div className="payment-hint" aria-live="polite">{paymentInstruction(payment)}</div></Section>
   </div><aside className="sidebar"><section className="panel"><div className="summary-head"><h2>Promo code</h2></div><div className="coupon-block"><div className="coupon-entry"><input aria-label="Promo code" placeholder="Enter code" value={couponInput} onChange={event=>setCouponInput(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();applyCoupon();}}}/><Button type="button" variant="control" onClick={applyCoupon}>Apply</Button></div><p className={couponError?'error':coupon?'success':''} aria-live="polite">{couponMessage||(coupon?'Your saved promo code is applied.':'Have a discount code? Apply it here.')}</p>{coupon&&<Button type="button" variant="control" className="remove-coupon" onClick={()=>{setCoupon(null);setCouponInput('');setCouponMessage('');}}>Remove code <X/></Button>}</div></section>
    <section className="panel"><div className="summary-head"><div><h2>Order Summary</h2><p>{calc.count} items from your cart</p></div><span className="summary-icon"><ShoppingBag/></span></div><div className="summary-lines" aria-live="polite"><div><span>Items Total <small>({calc.count} items)</small></span><strong data-testid="subtotal">{money(calc.subtotal)}</strong></div><div><span>Delivery Charge</span><strong>{shipping.available&&address.district?money(calc.shipping):'—'}</strong></div><div><span>Discount</span><strong className="discount">− {money(calc.discount)}</strong></div><div className="total-line"><span>Total</span><strong data-testid="total">{money(calc.total)}</strong></div></div><Button variant="checkout" type="submit" disabled={!ready||processing||!shipping.available} className="place-order"><span>{processing?'Saving order…':'Confirm Order'}</span><strong>{money(calc.total)}</strong><ArrowRight/></Button>{!shipping.available&&<p className="summary-delivery-warning">Select an address in a covered sample delivery zone to continue.</p>}<div className="trust-row"><ShieldCheck size={15}/>Secure checkout</div><p className="terms">By placing your order, you agree to our <Button variant="control" type="button" onClick={()=>setInfo('terms')}>Terms of Service</Button> and <Button variant="control" type="button" onClick={()=>setInfo('privacy')}>Privacy Policy</Button>.</p><div className="summary-assurance"><section className="help-card"><span className="help-icon"><CircleHelp/></span><div><strong>Need help with your order?</strong><p>Our customer support team is here to help.</p><Button type="button" variant="control" onClick={()=>setInfo('support')}>Contact customer support</Button></div></section><div className="secure-footer"><ShieldCheck/><div><strong>Your information is protected</strong><small>Your details stay in this browser.</small></div></div></div></section>
   </aside></div></form><footer className="page-footer">© 2026 Sholok Shopping <span>·</span> Shop with confidence</footer></main>

  <Modal open={selectionOpen} onClose={()=>setSelectionOpen(false)} title="Choose a delivery address" className="address-modal"><div className="address-modal-list">{addressBook.map(item=><AddressCard key={item.id} address={item} radioName="checkout-address-selection" selected={selectionCandidate===item.id} onSelect={()=>chooseAddress(item.id)}/>)}</div><div className="modal-actions"><Button type="button" variant="control" onClick={()=>setSelectionOpen(false)}>Cancel</Button><Button type="button" variant="checkout" disabled={!selectionCandidate} onClick={chooseAddress}>Confirm selection <Check/></Button></div></Modal>
  <Modal open={addOpen} onClose={()=>setAddOpen(false)} title="Add a delivery address" className="address-modal"><AddressEditor value={draft} onChange={updateDraft} errors={draftErrors} prefix="address"/><div className="address-editor-footer"><label className="save-address"><input type="checkbox" checked={draftSave} onChange={event=>setDraftSave(event.target.checked)}/>Save this address to your Address Book</label></div><div className="modal-actions"><Button type="button" variant="control" onClick={()=>setAddOpen(false)}>Cancel</Button><Button type="button" variant="checkout" onClick={event=>saveDraft(event as unknown as FormEvent,false)}>{draftSave?'Save address':'Use address'} <Check/></Button></div></Modal>
  <Modal open={editOpen} onClose={()=>{setEditOpen(false);setEditId(null);}} title="Edit delivery address" className="address-modal"><AddressEditor value={draft} onChange={updateDraft} errors={draftErrors} prefix="address"/><div className="modal-actions"><Button type="button" variant="control" onClick={()=>{setEditOpen(false);setEditId(null);}}>Cancel</Button><Button type="button" variant="checkout" onClick={event=>saveDraft(event as unknown as FormEvent,true)}>Save changes <Check/></Button></div></Modal>
  <Modal open={bookOpen} onClose={()=>setBookOpen(false)} title={`My Address Book (${addressBook.length})`} className="address-modal"><div className="address-book-toolbar"><p>Saved addresses stay in this browser. Your default address is marked below.</p><Button type="button" variant="control" className="address-add-button" onClick={()=>{setBookOpen(false);startAddAddress();}}><PlusCircle/>Add new address</Button></div>{addressBook.length? <div className="address-modal-list">{addressBook.map(item=><AddressCard key={item.id} address={item} selected={selectedAddressId===item.id} actions={<><Button type="button" variant="control" className="text-action" onClick={()=>setDefault(item.id)} disabled={item.isDefault}><Star size={15}/>{item.isDefault?'Default':'Set default'}</Button><Button type="button" variant="control" className="text-action" onClick={()=>startEditAddress(item)}><Pencil size={15}/>Edit</Button><Button type="button" variant="control" className="text-action destructive-action" onClick={()=>{setBookOpen(false);setDeleteId(item.id);}}><Trash2 size={15}/>Delete</Button></>}/>)}</div>:<div className="address-empty-state"><BookUser/><strong>No saved addresses yet</strong><p>Add an address to make future checkouts easier.</p><Button type="button" variant="checkout" onClick={()=>{setBookOpen(false);startAddAddress();}}>Add new address <PlusCircle/></Button></div>}</Modal>
  <Modal open={!!deleteId} onClose={()=>setDeleteId(null)} title="Delete this address?"><div className="delete-confirm-copy"><p>This removes the address from your Address Book. A previously confirmed order keeps its own delivery-address copy.</p><div className="modal-actions"><Button type="button" variant="control" onClick={()=>{setDeleteId(null);setBookOpen(true);}}>Cancel</Button><Button type="button" variant="checkout" className="delete-confirm-button" onClick={()=>deleteId&&deleteAddress(deleteId)}><Trash2/>Delete address</Button></div></div></Modal>
  <Modal open={!!confirmed} onClose={()=>{setConfirmed(null);setProgressStep(0);}} title="Order Confirmed!">{confirmed&&<><div className="success-check"><PackageCheck/></div><h2>Thank you for your order.</h2><div className="modal-copy confirmation-message"><p>Your order has been received successfully.</p></div><div className="demo-order-number">ORDER NUMBER<strong>{confirmed.id}</strong><span>Order date · {new Date(confirmed.date).toLocaleDateString('en-BD',{year:'numeric',month:'long',day:'numeric'})}</span></div><div className="order-confirm-details"><h3>Customer & delivery</h3><p><strong>{confirmed.address.fullName} · {confirmed.address.phone}</strong><br/>{addressLines(confirmed.address)}</p><div><span>Payment method</span><strong>{paymentNames[confirmed.payment]}</strong></div><h3>Order items</h3>{confirmed.products.map(product=><div className="confirmation-product" key={product.id}><span>{product.name}<small>Qty {product.quantity} · {money(product.price)} each</small></span><strong>{money(product.price*product.quantity)}</strong></div>)}<h3>Order summary</h3><div><span>Subtotal</span><strong>{money(confirmed.subtotal)}</strong></div><div><span>Delivery charge</span><strong>{money(confirmed.shipping)}</strong></div><div><span>Discount</span><strong>− {money(confirmed.discount)}</strong></div><div className="confirmation-total"><span>Total amount</span><strong>{money(confirmed.total)}</strong></div><h3>Shipment details · sample</h3><div><span>Shipment number</span><strong>{confirmed.id}-S01</strong></div><div><span>Vendor</span><strong>Sample vendor</strong></div><div><span>Shipment items</span><strong>{confirmed.products.length} items</strong></div><div><span>Delivery status</span><strong>Processing · sample</strong></div><div><span>Estimated delivery</span><strong>{delivery(confirmed.address).estimate}</strong></div></div><Button variant="checkout" onClick={()=>{setConfirmed(null);setProgressStep(0);}}>Continue Shopping <ArrowRight/></Button></>}</Modal>
  <Modal open={!!info} onClose={()=>setInfo(null)} title={info==='terms'?'Terms of Service':info==='privacy'?'Privacy Policy':'Order support'}>{info==='terms'?<p className="modal-copy">Orders are saved only in your browser and are not sent to a shop. Online payment options do not process payments. Product prices and delivery charges are illustrative values.</p>:info==='privacy'?<p className="modal-copy">Your cart, addresses, preferences and completed orders are stored locally in this browser. No payment credentials are collected. Clearing browser data removes these records.</p>:<div className="modal-copy"><p>Keep your order number from the confirmation for reference. Orders cannot be tracked or delivered through this page.</p><p>For checkout assistance, verify your delivery address, select at least one item and enter a valid Bangladesh mobile number.</p></div>}</Modal>
 </>;
}