// One call per layout. JS owns the DOM and supplies each measured height.
// The same buffer receives (left, top) pairs in document order.
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

const MAX: usize = 8192;
static mut CARDS: [[f64; 2]; MAX] = [[0.; 2]; MAX];
#[no_mangle]
pub extern "C" fn buffer() -> *mut [f64; 2] {
    core::ptr::addr_of_mut!(CARDS).cast()
}

#[no_mangle]
pub extern "C" fn layout(len: usize, columns: usize, stride: f64, gap: f64) -> f64 {
    if len > MAX || columns == 0 || columns > 64 {
        return -1.;
    }
    let mut bottoms = [0.; 64];
    let mut height: f64 = 0.;
    for i in 0..len {
        let mut col = 0;
        for j in 1..columns {
            if bottoms[j] < bottoms[col] {
                col = j;
            }
        }
        // Single-threaded wasm, no host callbacks during layout.
        let card = unsafe { &mut CARDS[i] };
        let bottom = bottoms[col] + card[0];
        *card = [stride * col as f64, bottoms[col]];
        bottoms[col] = bottom + gap;
        height = height.max(bottom);
    }
    height
}
