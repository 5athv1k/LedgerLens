import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

def generate_sample_ledgers():
    samples_dir = Path("static/samples")
    samples_dir.mkdir(parents=True, exist_ok=True)

    # 1. Sample Kannada + English Kirana Ledger
    img1 = Image.new("RGB", (1200, 1600), color=(250, 248, 240))
    draw1 = ImageDraw.Draw(img1)

    # Notebook header & margins
    draw1.rectangle([40, 40, 1160, 1560], outline=(180, 170, 150), width=2)
    # Red margin line
    draw1.line([(180, 40), (180, 1560)], fill=(220, 100, 100), width=2)
    draw1.line([(185, 40), (185, 1560)], fill=(220, 100, 100), width=1)

    # Ruled horizontal lines
    for y in range(160, 1500, 70):
        draw1.line([(40, y), (1160, y)], fill=(190, 210, 230), width=1)

    # Ledger header
    draw1.text((350, 60), "SRI MANJUNATHA PROVISION STORES", fill=(30, 40, 70))
    draw1.text((450, 100), "CREDIT KHATA - PAGE 14", fill=(80, 80, 100))

    # Column titles
    draw1.text((70, 175), "DATE", fill=(60, 60, 80))
    draw1.text((210, 175), "CUSTOMER & ITEMS", fill=(60, 60, 80))
    draw1.text((720, 175), "UDHAAR (₹)", fill=(180, 30, 30))
    draw1.text((880, 175), "JAMA (₹)", fill=(30, 130, 30))
    draw1.text((1020, 175), "BAL (₹)", fill=(40, 40, 80))

    # Sample rows (simulated handwriting entries)
    rows1 = [
        ("15/10/26", "Ramesh Anna (ರಮೇಶ್ ಅಣ್ಣ) - Rice 25kg + Oil", "2,450", "-", "2,450"),
        ("18/10/26", "Suresh Tailor (ಸುರೇಶ್) - Atta, Dal, Sugar", "1,180", "-", "3,630"),
        ("22/10/26", "Ramesh Anna - Cash Paid (Jama)", "-", "2,000", "1,630"),
        ("25/10/26", "Anita Sharma (अनीता) - Masala & Ghee", "850", "-", "2,480"),
        ("28/10/26", "Patel Auto Garage - Biscuits & Soaps", "4,300", "-", "6,780"),
        ("02/11/26", "Anita Sharma - GPay Received", "-", "500", "6,280"),
        ("05/11/26", "Manjunatha Canteen - Milk & Coffee", "2,500", "-", "8,780"),
        ("10/11/26", "Patel Auto - Cash Repayment", "-", "2,000", "6,780"),
    ]

    cur_y = 245
    for r in rows1:
        draw1.text((65, cur_y), r[0], fill=(20, 30, 60))
        draw1.text((205, cur_y), r[1], fill=(20, 30, 60))
        draw1.text((740, cur_y), r[2], fill=(160, 20, 20))
        draw1.text((900, cur_y), r[3], fill=(20, 120, 20))
        draw1.text((1030, cur_y), r[4], fill=(20, 30, 60))
        cur_y += 70

    # Page Total Footer
    draw1.line([(40, 1360), (1160, 1360)], fill=(80, 80, 100), width=2)
    draw1.text((210, 1380), "PAGE TOTAL (ಒಟ್ಟು ಮೊತ್ತ)", fill=(40, 40, 60))
    draw1.text((730, 1380), "₹11,280", fill=(180, 20, 20))
    draw1.text((890, 1380), "₹4,500", fill=(20, 140, 20))
    draw1.text((1020, 1380), "₹6,780", fill=(20, 40, 80))

    img1.save(samples_dir / "ledger_sample_kannada_english.jpg", "JPEG", quality=90)

    # 2. Sample Hindi / Devanagari Kirana Ledger
    img2 = Image.new("RGB", (1200, 1600), color=(252, 250, 242))
    draw2 = ImageDraw.Draw(img2)
    draw2.rectangle([40, 40, 1160, 1560], outline=(170, 160, 140), width=2)
    draw2.line([(180, 40), (180, 1560)], fill=(230, 90, 90), width=2)

    for y in range(160, 1500, 70):
        draw2.line([(40, y), (1160, y)], fill=(200, 215, 230), width=1)

    draw2.text((380, 60), "SHRI GANESH KIRANA BHANDAR", fill=(40, 30, 60))
    draw2.text((450, 100), "DAILY UDHAAR REGISTER - PAGE 32", fill=(90, 80, 90))

    draw2.text((70, 175), "TARIKH", fill=(60, 60, 80))
    draw2.text((210, 175), "GRAHAK KA NAAM & VASTU", fill=(60, 60, 80))
    draw2.text((720, 175), "BAAKI/UDHAAR", fill=(180, 30, 30))
    draw2.text((880, 175), "JAMA/ROKDA", fill=(30, 130, 30))
    draw2.text((1020, 175), "NET SHESH", fill=(40, 40, 80))

    rows2 = [
        ("01/11/26", "Vikram Singh (विक्रम सिंह) - Atta 20kg", "840", "-", "840"),
        ("03/11/26", "Sharmaji Mistri (शर्माजी) - Ghee, Chaipatti", "620", "-", "1,460"),
        ("06/11/26", "Sunita Ben (सुनीता बेन) - Dal, Tel, Masala", "1,350", "-", "2,810"),
        ("09/11/26", "Vikram Singh - Rokda Jama (Cash)", "-", "500", "2,310"),
        ("12/11/26", "Gupta Dairy (गुप्ता डेयरी) - Sugar Bag 50kg", "2,100", "-", "4,410"),
        ("15/11/26", "Sharmaji Mistri - UPI se Jama", "-", "620", "3,790"),
        ("18/11/26", "Sunita Ben - Partial Jama", "-", "500", "3,290"),
    ]

    cur_y = 245
    for r in rows2:
        draw2.text((65, cur_y), r[0], fill=(20, 30, 60))
        draw2.text((205, cur_y), r[1], fill=(20, 30, 60))
        draw2.text((740, cur_y), r[2], fill=(160, 20, 20))
        draw2.text((900, cur_y), r[3], fill=(20, 120, 20))
        draw2.text((1030, cur_y), r[4], fill=(20, 30, 60))
        cur_y += 70

    draw2.line([(40, 1360), (1160, 1360)], fill=(80, 80, 100), width=2)
    draw2.text((210, 1380), "PUL JOD (GRAND TOTAL)", fill=(40, 40, 60))
    draw2.text((730, 1380), "₹4,910", fill=(180, 20, 20))
    draw2.text((890, 1380), "₹1,620", fill=(20, 140, 20))
    draw2.text((1020, 1380), "₹3,290", fill=(20, 40, 80))

    img2.save(samples_dir / "ledger_sample_hindi_devanagari.jpg", "JPEG", quality=90)

    # 3. Sample Mismatched / Discrepancy Ledger for Verification Testing
    img3 = Image.new("RGB", (1200, 1600), color=(252, 246, 238))
    draw3 = ImageDraw.Draw(img3)
    draw3.rectangle([40, 40, 1160, 1560], outline=(170, 160, 140), width=2)
    draw3.line([(180, 40), (180, 1560)], fill=(230, 90, 90), width=2)

    for y in range(160, 1500, 70):
        draw3.line([(40, y), (1160, y)], fill=(200, 215, 230), width=1)

    draw3.text((360, 60), "RAO & SONS WHOLESALE & RETAIL", fill=(40, 30, 60))
    draw3.text((430, 100), "KHATA REGISTER - PAGE 8 (AUDIT TEST)", fill=(180, 50, 50))

    draw3.text((70, 175), "DATE", fill=(60, 60, 80))
    draw3.text((210, 175), "CUSTOMER", fill=(60, 60, 80))
    draw3.text((720, 175), "DEBIT (₹)", fill=(180, 30, 30))
    draw3.text((880, 175), "CREDIT (₹)", fill=(30, 130, 30))
    draw3.text((1020, 175), "BAL (₹)", fill=(40, 40, 80))

    rows3 = [
        ("02/11/26", "Mohan Das - Soap & Shampoos", "1,200", "-", "1,200"),
        ("05/11/26", "Kishore Kumar - Groundnut Oil 10L", "1,850", "-", "3,050"),
        ("08/11/26", "Mohan Das - Payment", "-", "1,000", "2,050"),
        ("11/11/26", "Kalyan Jewellers Staff - Dry fruits", "3,400", "-", "5,450"),
        ("14/11/26", "Kishore Kumar - Cash Repayment", "-", "850", "4,600"),
    ]

    cur_y = 245
    for r in rows3:
        draw3.text((65, cur_y), r[0], fill=(20, 30, 60))
        draw3.text((205, cur_y), r[1], fill=(20, 30, 60))
        draw3.text((740, cur_y), r[2], fill=(160, 20, 20))
        draw3.text((900, cur_y), r[3], fill=(20, 120, 20))
        draw3.text((1030, cur_y), r[4], fill=(20, 30, 60))
        cur_y += 70

    # Intentionally erroneous merchant total: actual debit is 6450, merchant wrote 7450!
    draw3.line([(40, 1360), (1160, 1360)], fill=(180, 40, 40), width=2)
    draw3.text((210, 1380), "WRITTEN PAGE TOTAL", fill=(180, 30, 30))
    draw3.text((730, 1380), "₹7,450 (Error)", fill=(180, 20, 20))
    draw3.text((890, 1380), "₹1,850", fill=(20, 140, 20))
    draw3.text((1020, 1380), "₹5,600", fill=(20, 40, 80))

    img3.save(samples_dir / "ledger_sample_discrepancy_test.jpg", "JPEG", quality=90)
    print("Generated 3 realistic sample ledger images in static/samples/")

if __name__ == "__main__":
    generate_sample_ledgers()
