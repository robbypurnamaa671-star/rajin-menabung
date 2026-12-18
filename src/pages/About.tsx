import { Card, Page, Section } from '../components/ui'

export default function About() {
  return (
    <Page title="Tentang Rajin Menabung" back>
      <div className="mb-6 flex flex-col items-center text-center">
        <img src="./favicon.svg" alt="" className="h-20 w-20" />
        <h2 className="mt-3 text-xl font-bold">Rajin Menabung</h2>
        <p className="text-sm text-muted">Versi 1.0.0</p>
        <p className="mt-2 max-w-sm text-sm">Pendamping kebiasaan menabung yang sederhana. Mulai dari Rp5.000, buat target sesuai kemampuan, dan lihat tabunganmu tumbuh.</p>
      </div>
      <Section title="Privasi">
        <Card className="text-sm leading-relaxed">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>Tanpa login, tanpa akun, tanpa server.</li>
            <li>Semua data tersimpan hanya di perangkat ini dan tidak pernah dikirim ke mana pun.</li>
            <li>Tidak ada iklan atau pelacakan pihak ketiga. Aplikasi tidak meminta izin internet.</li>
            <li>Data akan hilang jika aplikasi dihapus atau data aplikasi dibersihkan. Gunakan Ekspor data secara berkala.</li>
          </ul>
        </Card>
      </Section>
      <Section title="Penting diketahui">
        <Card className="text-sm leading-relaxed">
          Rajin Menabung adalah alat pencatatan dan perencanaan tabungan. Aplikasi ini bukan aplikasi bank, dompet digital, atau investasi, tidak menyimpan uang sungguhan, dan tidak terhubung ke rekening mana pun.
        </Card>
      </Section>
    </Page>
  )
}
