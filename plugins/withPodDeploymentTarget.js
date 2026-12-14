const { withPodfile } = require('expo/config-plugins');

// Xcode 27 refuses to build targets whose deployment target is below iOS 15.
// Some pods (AsyncStorage, RNSVG resource bundles) still declare 12.x/13.x, so
// raise every pod target to at least the app's own minimum.
const MARKER = '# @generated withPodDeploymentTarget';
const MIN_TARGET = '16.4';

const SNIPPET = `
    ${MARKER}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        current = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current.nil? || Gem::Version.new(current) < Gem::Version.new('${MIN_TARGET}')
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${MIN_TARGET}'
        end
      end
    end
`;

module.exports = function withPodDeploymentTarget(config) {
  return withPodfile(config, (cfg) => {
    const contents = cfg.modResults.contents;
    if (contents.includes(MARKER)) return cfg;

    const anchor = /react_native_post_install\([\s\S]*?\n {4}\)\n/;
    if (!anchor.test(contents)) {
      throw new Error('withPodDeploymentTarget: could not find react_native_post_install in Podfile');
    }
    cfg.modResults.contents = contents.replace(anchor, (match) => match + SNIPPET);
    return cfg;
  });
};
