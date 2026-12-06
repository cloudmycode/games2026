#import "TideDockServices.h"
#import <GoogleMobileAds/GoogleMobileAds.h>
#import <StoreKit/StoreKit.h>
#import <UIKit/UIKit.h>
#import "platform/apple/JsbBridgeWrapper.h"
#include "engine/Engine.h"
#include "base/Scheduler.h"
#include <string>

@interface TideDockServices () <GADFullScreenContentDelegate>
@property(nonatomic, retain) GADRewardedAd *ad;
@property(nonatomic, retain) GADRewardedAd *presentingAd;
@property(nonatomic, copy) NSString *pending;
@property(nonatomic) BOOL loading;
@property(nonatomic) BOOL showing;
@property(nonatomic) BOOL earned;
@property(nonatomic) NSTimeInterval loadedAt;
@end

@implementation TideDockServices
+ (void)start {
    static TideDockServices *service;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        service = [[TideDockServices alloc] init];
        JsbBridgeWrapper *bridge = [JsbBridgeWrapper sharedInstance];
        [bridge addScriptEventListener:@"TideDock.reward" listener:[^(NSString *identifier) {
            dispatch_async(dispatch_get_main_queue(), ^{ [service requestReward:identifier]; });
        } copy]];
        [bridge addScriptEventListener:@"TideDock.review" listener:[^(NSString *identifier) {
            dispatch_async(dispatch_get_main_queue(), ^{
                UIViewController *root = UIApplication.sharedApplication.delegate.window.rootViewController;
                if (root.view.window.windowScene) {
                    [SKStoreReviewController requestReviewInScene:root.view.window.windowScene];
                    [service reply:identifier status:@"done"];
                } else [service reply:identifier status:@"unavailable"];
            });
        } copy]];
        [GADMobileAds.sharedInstance startWithCompletionHandler:^(GADInitializationStatus *status) { [service preload]; }];
    });
}

- (void)reply:(NSString *)identifier status:(NSString *)status {
    const std::string event = std::string("TideDock.result.") + identifier.UTF8String;
    const std::string result = status.UTF8String;
    CC_CURRENT_ENGINE()->getScheduler()->performFunctionInCocosThread([event, result]() {
        @autoreleasepool {
            [[JsbBridgeWrapper sharedInstance] dispatchEventToScript:[NSString stringWithUTF8String:event.c_str()]
                arg:[NSString stringWithUTF8String:result.c_str()]];
        }
    });
}

- (void)preload {
    if (self.loading || self.ad) return;
    self.loading = YES;
    NSString *unit = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"TideDockRewardedUnitID"];
    [GADRewardedAd loadWithAdUnitID:unit request:[GADRequest request]
        completionHandler:^(GADRewardedAd *ad, NSError *error) {
            self.loading = NO;
            if (error) {
                if (self.pending) [self finishReward:@"unavailable"];
                return;
            }
            self.ad = ad;
            self.loadedAt = NSDate.timeIntervalSinceReferenceDate;
            if (self.pending) [self showReward];
        }];
}

- (void)requestReward:(NSString *)identifier {
    if (self.pending) { [self reply:identifier status:@"unavailable"]; return; }
    self.pending = identifier;
    self.earned = NO;
    if (NSDate.timeIntervalSinceReferenceDate - self.loadedAt >= 55 * 60) self.ad = nil;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        if ([self.pending isEqualToString:identifier] && !self.showing) [self finishReward:@"unavailable"];
    });
    if (self.ad) [self showReward];
    else [self preload];
}

- (void)showReward {
    if (!self.pending || self.showing || !self.ad) return;
    UIViewController *root = UIApplication.sharedApplication.delegate.window.rootViewController;
    if (!root.view.window || root.presentedViewController) { [self finishReward:@"unavailable"]; return; }
    self.presentingAd = self.ad;
    GADRewardedAd *ad = self.presentingAd;
    self.ad = nil;
    self.showing = YES;
    ad.fullScreenContentDelegate = self;
    [ad presentFromRootViewController:root userDidEarnRewardHandler:^{ self.earned = YES; }];
}

- (void)adWillPresentFullScreenContent:(id<GADFullScreenPresentingAd>)ad { [self reply:self.pending status:@"shown"]; }
- (void)adDidDismissFullScreenContent:(id<GADFullScreenPresentingAd>)ad { [self finishReward:self.earned ? @"rewarded" : @"closed"]; }
- (void)ad:(id<GADFullScreenPresentingAd>)ad didFailToPresentFullScreenContentWithError:(NSError *)error { [self finishReward:@"failed"]; }

- (void)finishReward:(NSString *)status {
    NSString *identifier = [[self.pending copy] autorelease];
    self.pending = nil;
    self.showing = NO;
    self.earned = NO;
    self.presentingAd = nil;
    if (identifier) [self reply:identifier status:status];
    if ([status isEqualToString:@"rewarded"] || [status isEqualToString:@"closed"]) [self preload];
}
@end
