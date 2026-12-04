import Foundation
import CoreLocation
import Combine

@MainActor
final class NearbyLocation: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published private(set) var region: String?
    @Published private(set) var updateID = 0
    @Published private(set) var message: String?
    @Published private(set) var loading = false
    private let manager = CLLocationManager()
    private let geocoder = CLGeocoder()
    private var timeout: Task<Void, Never>?
    override init() {
        super.init(); manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
    }
    func request() {
        guard !loading else { return }
        message = nil; loading = true
        switch manager.authorizationStatus {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: startTimeout(); manager.requestLocation()
        default: finish("未允许定位。你可以手动选择城市或邮政编码，或在系统设置中开启定位。")
        }
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard loading else { return }
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse: startTimeout(); manager.requestLocation()
        case .denied, .restricted: finish("未允许定位。你可以手动选择城市或邮政编码，或在系统设置中开启定位。")
        default: break
        }
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard loading, let location = locations.last, location.horizontalAccuracy >= 0,
              abs(location.timestamp.timeIntervalSinceNow) < 120 else { return }
        geocoder.reverseGeocodeLocation(location) { [weak self] places, error in
            Task { @MainActor in
                guard let self, self.loading else { return }
                guard error == nil, let place = places?.first, place.isoCountryCode == "US" else {
                    self.finish("无法识别美国地区，请手动选择城市或邮政编码。"); return
                }
                let value = place.postalCode ?? [place.locality, place.administrativeArea].compactMap { $0 }.joined(separator: ", ")
                guard !value.isEmpty else { self.finish("定位暂时不可用，请手动选择城市或邮政编码。"); return }
                self.timeout?.cancel(); self.loading = false; self.message = nil
                // Force a refresh when the user explicitly locates the same region again.
                self.region = value; self.updateID += 1
            }
        }
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        finish("定位暂时不可用，请手动选择城市或邮政编码。")
    }
    private func startTimeout() {
        timeout?.cancel()
        timeout = Task { [weak self] in
            try? await Task.sleep(for: .seconds(20))
            guard !Task.isCancelled, let self, self.loading else { return }
            self.geocoder.cancelGeocode(); self.finish("定位暂时不可用，请手动选择城市或邮政编码。")
        }
    }
    private func finish(_ text: String) { timeout?.cancel(); loading = false; message = text }
}
