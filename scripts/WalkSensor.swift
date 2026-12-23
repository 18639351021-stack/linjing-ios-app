import ARKit
import AVFoundation
import CoreMotion

class MeterController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(WalkSensor())
    }
}

@objc(WalkSensor)
public class WalkSensor: CAPPlugin, CAPBridgedPlugin, ARSessionDelegate {
    public let identifier = "WalkSensor"
    public let jsName = "WalkSensor"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "begin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise)
    ]
    private var ar: ARSession?
    private let motion = CMMotionManager()
    private var token = ""
    private var lastFrame: TimeInterval = 0
    private var idle = false

    public override func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(background),
            name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    @objc private func background() {
        if !token.isEmpty { fail("离开前台，测量已停止") }
    }

    private func shutdown() {
        ar?.delegate = nil
        ar?.pause()
        ar = nil
        motion.stopAccelerometerUpdates()
        if !token.isEmpty { UIApplication.shared.isIdleTimerDisabled = idle }
        token = ""
    }

    private func fail(_ message: String) {
        notifyListeners("sample", data: ["token":token, "error":message])
        shutdown()
    }

    @objc func finish(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if call.getString("token") == self.token { self.shutdown() }
            call.resolve()
        }
    }

    @objc func begin(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.shutdown()
            guard let key = call.getString("token"), !key.isEmpty else { call.reject("测量参数错误"); return }
            self.token = key
            self.idle = UIApplication.shared.isIdleTimerDisabled
            UIApplication.shared.isIdleTimerDisabled = true
            if call.getString("mode") == "steps" {
                guard self.motion.isAccelerometerAvailable else {
                    self.shutdown()
                    call.reject("设备没有可用的加速度计")
                    return
                }
                self.motion.accelerometerUpdateInterval = 0.025
                self.motion.startAccelerometerUpdates(to: .main) { [weak self] data, error in
                    guard let self = self, self.token == key else { return }
                    guard let d = data else { self.fail("无法读取运动传感器"); return }
                    let a = d.acceleration
                    let norm = sqrt(a.x*a.x + a.y*a.y + a.z*a.z)
                    self.notifyListeners("sample", data: ["token":key,"t":d.timestamp*1000,"a":norm*9.80665])
                }
                call.resolve()
                return
            }
            guard ARWorldTrackingConfiguration.isSupported else {
                self.shutdown()
                call.reject("此设备不支持 ARKit，请使用步测")
                return
            }
            AVCaptureDevice.requestAccess(for: .video) { allowed in
                DispatchQueue.main.async {
                    guard self.token == key else { call.reject("已取消"); return }
                    guard allowed else {
                        self.shutdown()
                        call.reject("请开启相机权限或改用步测")
                        return
                    }
                    let session = ARSession()
                    session.delegateQueue = .main
                    session.delegate = self
                    self.ar = session
                    self.lastFrame = 0
                    let config = ARWorldTrackingConfiguration()
                    config.worldAlignment = .gravity
                    session.run(config)
                    call.resolve()
                }
            }
        }
    }

    public func session(_ session: ARSession, didUpdate frame: ARFrame) {
        guard session === ar, frame.timestamp - lastFrame >= 0.045 else { return }
        lastFrame = frame.timestamp
        let p = frame.camera.transform.columns.3
        var valid = false
        if case .normal = frame.camera.trackingState { valid = true }
        notifyListeners("sample", data: ["token":token, "t":frame.timestamp*1000,
            "ok":valid,"x":Double(p.x),"z":Double(p.z)])
    }

    public func sessionWasInterrupted(_ session: ARSession) {
        if session === ar { fail("相机跟踪中断，请重新测量") }
    }

    public func session(_ session: ARSession, didFailWithError error: Error) {
        if session === ar { fail("相机跟踪失败，请重试或改用步测") }
    }
}